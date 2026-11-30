-- 1. Extend qard_domicilios with inheritance and 30x30 protocol columns (non-destructive)
ALTER TABLE public.qard_domicilios
  ADD COLUMN IF NOT EXISTS address_declared_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS liveness_approved_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS inheritance_source_qard TEXT,
  ADD COLUMN IF NOT EXISTS inheritance_source_card_id UUID REFERENCES public.qard_sub_qr(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS inherited_from_version INTEGER,
  ADD COLUMN IF NOT EXISTS is_30x30_protocol BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS protocol_started_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS days_completed_30x30 INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS witnesses_validated_30x30 INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS witnesses_required INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS days_required INTEGER NOT NULL DEFAULT 3;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'qard_domicilios_days_completed_nonneg') THEN
    ALTER TABLE public.qard_domicilios ADD CONSTRAINT qard_domicilios_days_completed_nonneg CHECK (days_completed_30x30 >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'qard_domicilios_witnesses_nonneg') THEN
    ALTER TABLE public.qard_domicilios ADD CONSTRAINT qard_domicilios_witnesses_nonneg CHECK (witnesses_validated_30x30 >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'qard_domicilios_witnesses_req_check') THEN
    ALTER TABLE public.qard_domicilios ADD CONSTRAINT qard_domicilios_witnesses_req_check CHECK (witnesses_required IN (3, 30));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'qard_domicilios_days_req_check') THEN
    ALTER TABLE public.qard_domicilios ADD CONSTRAINT qard_domicilios_days_req_check CHECK (days_required IN (3, 30));
  END IF;
END $$;

-- 2. Create public.address_certificates (exact 4-step order: CREATE -> GRANT -> RLS -> POLICY)
CREATE TABLE IF NOT EXISTS public.address_certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id UUID REFERENCES public.qard_sub_qr(id) ON DELETE CASCADE,
  qard_number TEXT NOT NULL,
  user_id UUID NOT NULL,
  domicilio_id UUID REFERENCES public.qard_domicilios(id) ON DELETE SET NULL,
  domicilio_version INTEGER NOT NULL DEFAULT 1,
  holder_name TEXT NOT NULL,
  municipio TEXT NOT NULL,
  estado TEXT NOT NULL,
  pdf_url TEXT,
  verification_token TEXT NOT NULL UNIQUE,
  hash_sha256 TEXT NOT NULL UNIQUE,
  verification_level INTEGER NOT NULL CHECK (verification_level BETWEEN 0 AND 3),
  inheritance_source UUID REFERENCES public.qard_sub_qr(id) ON DELETE SET NULL,
  is_30x30_protocol BOOLEAN NOT NULL DEFAULT false,
  days_remaining_30x30 INTEGER,
  days_completed_30x30 INTEGER NOT NULL DEFAULT 0,
  witnesses_validated_30x30 INTEGER NOT NULL DEFAULT 0,
  issued_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_address_certificates_user_created ON public.address_certificates (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_address_certificates_qard_created ON public.address_certificates (qard_number, created_at DESC);

GRANT SELECT ON public.address_certificates TO authenticated;
GRANT ALL ON public.address_certificates TO service_role;

ALTER TABLE public.address_certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own certificates" ON public.address_certificates;
CREATE POLICY "Users can view own certificates"
  ON public.address_certificates FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND NOT coalesce((auth.jwt()->>'is_anonymous')::boolean, false));

DROP TRIGGER IF EXISTS address_certificates_inmutable ON public.address_certificates;
CREATE TRIGGER address_certificates_inmutable
  BEFORE UPDATE OR DELETE ON public.address_certificates
  FOR EACH ROW EXECUTE FUNCTION public.qard_documento_inmutable();

-- 3. Guard trigger: a child card can NEVER reach 3/3 or 'valid' without completing its own witnesses
CREATE OR REPLACE FUNCTION public.qard_domicilio_child_witness_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF right(NEW.qard_number, 2) <> '00' AND (NEW.progress = 3 OR NEW.status = 'valid') THEN
    IF NEW.witnesses_validated_30x30 < NEW.witnesses_required OR NEW.days_completed_30x30 < NEW.days_required THEN
      RAISE EXCEPTION 'Una tarjeta hija no puede alcanzar nivel 3/3 sin completar sus propios testigos (% de % testigos, % de % días)',
        NEW.witnesses_validated_30x30, NEW.witnesses_required, NEW.days_completed_30x30, NEW.days_required;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_qard_domicilio_child_witness_guard ON public.qard_domicilios;
CREATE TRIGGER trg_qard_domicilio_child_witness_guard
  BEFORE INSERT OR UPDATE ON public.qard_domicilios
  FOR EACH ROW EXECUTE FUNCTION public.qard_domicilio_child_witness_guard();

-- 4. Inheritance trigger when a new child card is created and Principal already has 3/3 valid
CREATE OR REPLACE FUNCTION public.qard_domicilio_herencia_al_crear_hija()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  p_card public.qard_sub_qr;
  p_dom public.qard_domicilios;
BEGIN
  IF NEW.sub_index = 0 THEN
    RETURN NEW;
  END IF;

  SELECT * INTO p_card
  FROM public.qard_sub_qr
  WHERE titular_user_id = NEW.titular_user_id AND sub_index = 0
  LIMIT 1;

  IF p_card.id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO p_dom
  FROM public.qard_domicilios
  WHERE owner_id = NEW.titular_user_id
    AND qard_number = p_card.qard_number
    AND progress = 3
    AND status = 'valid'
  LIMIT 1;

  IF p_dom.id IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.qard_domicilios (
    owner_id, qard_number, calle, numero, colonia, cp, municipio, estado,
    version, progress, status, verified_at,
    address_declared_at, liveness_approved_at,
    inheritance_source_qard, inheritance_source_card_id, inherited_from_version,
    is_30x30_protocol, protocol_started_at,
    days_completed_30x30, witnesses_validated_30x30,
    witnesses_required, days_required
  ) VALUES (
    NEW.titular_user_id, NEW.qard_number,
    p_dom.calle, p_dom.numero, p_dom.colonia, p_dom.cp, p_dom.municipio, p_dom.estado,
    1, 2, 'pending', NULL,
    coalesce(p_dom.address_declared_at, p_dom.created_at),
    coalesce(p_dom.liveness_approved_at, p_dom.verified_at, now()),
    p_card.qard_number, p_card.id, p_dom.version,
    false, NULL,
    0, 0,
    3, 3
  )
  ON CONFLICT (owner_id, qard_number) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_qard_domicilio_herencia_hija ON public.qard_sub_qr;
CREATE TRIGGER trg_qard_domicilio_herencia_hija
  AFTER INSERT ON public.qard_sub_qr
  FOR EACH ROW EXECUTE FUNCTION public.qard_domicilio_herencia_al_crear_hija();

-- 5. Inheritance trigger when Principal transitions to 3/3 valid (pre-fills existing child cards without address at 2/3)
CREATE OR REPLACE FUNCTION public.qard_domicilio_herencia_desde_principal()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  p_card_id UUID;
  ahorro_num TEXT;
BEGIN
  IF right(NEW.qard_number, 2) <> '00' THEN
    RETURN NEW;
  END IF;

  IF NOT (NEW.progress = 3 AND NEW.status = 'valid') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.progress = 3 AND OLD.status = 'valid' THEN
    RETURN NEW;
  END IF;

  SELECT id INTO p_card_id
  FROM public.qard_sub_qr
  WHERE titular_user_id = NEW.owner_id AND qard_number = NEW.qard_number
  LIMIT 1;

  -- Existing child cards in qard_sub_qr without an address row yet inherit 2/3
  INSERT INTO public.qard_domicilios (
    owner_id, qard_number, calle, numero, colonia, cp, municipio, estado,
    version, progress, status, verified_at,
    address_declared_at, liveness_approved_at,
    inheritance_source_qard, inheritance_source_card_id, inherited_from_version,
    is_30x30_protocol, protocol_started_at,
    days_completed_30x30, witnesses_validated_30x30,
    witnesses_required, days_required
  )
  SELECT
    NEW.owner_id, s.qard_number,
    NEW.calle, NEW.numero, NEW.colonia, NEW.cp, NEW.municipio, NEW.estado,
    1, 2, 'pending', NULL,
    coalesce(NEW.address_declared_at, NEW.created_at),
    coalesce(NEW.liveness_approved_at, NEW.verified_at, now()),
    NEW.qard_number, p_card_id, NEW.version,
    false, NULL,
    0, 0,
    3, 3
  FROM public.qard_sub_qr s
  WHERE s.titular_user_id = NEW.owner_id
    AND s.sub_index <> 0
    AND s.estado <> 'cancelada'
  ON CONFLICT (owner_id, qard_number) DO NOTHING;

  -- Virtual Ahorro 10 card also inherits 2/3 if it has no address row yet
  ahorro_num := left(NEW.qard_number, 14) || '10';
  INSERT INTO public.qard_domicilios (
    owner_id, qard_number, calle, numero, colonia, cp, municipio, estado,
    version, progress, status, verified_at,
    address_declared_at, liveness_approved_at,
    inheritance_source_qard, inheritance_source_card_id, inherited_from_version,
    is_30x30_protocol, protocol_started_at,
    days_completed_30x30, witnesses_validated_30x30,
    witnesses_required, days_required
  ) VALUES (
    NEW.owner_id, ahorro_num,
    NEW.calle, NEW.numero, NEW.colonia, NEW.cp, NEW.municipio, NEW.estado,
    1, 2, 'pending', NULL,
    coalesce(NEW.address_declared_at, NEW.created_at),
    coalesce(NEW.liveness_approved_at, NEW.verified_at, now()),
    NEW.qard_number, p_card_id, NEW.version,
    false, NULL,
    0, 0,
    3, 3
  )
  ON CONFLICT (owner_id, qard_number) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_qard_domicilio_herencia_desde_principal ON public.qard_domicilios;
CREATE TRIGGER trg_qard_domicilio_herencia_desde_principal
  AFTER INSERT OR UPDATE OF progress, status ON public.qard_domicilios
  FOR EACH ROW EXECUTE FUNCTION public.qard_domicilio_herencia_desde_principal();

-- 6. Update qard_private.qard_domicilio_guardar with 30x30 Friction Rule & Principal Propagation
CREATE OR REPLACE FUNCTION qard_private.qard_domicilio_guardar(_qard text, _address jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  u uuid := auth.uid();
  n text := regexp_replace(coalesce(_qard, ''), '[^0-9]', '', 'g');
  prev public.qard_domicilios;
  a public.qard_domicilios;
  k text;
  v_calle text;
  v_numero text;
  v_colonia text;
  v_cp text;
  v_municipio text;
  v_estado text;
  is_principal boolean;
  addr_changed boolean;
  activate_30x30 boolean;
BEGIN
  IF u IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'Inicia sesión';
  END IF;
  IF length(n) <> 16 OR NOT (
    EXISTS (SELECT 1 FROM public.qard_sub_qr WHERE titular_user_id = u AND qard_number = n)
    OR (right(n, 2) = '10' AND EXISTS (SELECT 1 FROM public.qard_sub_qr WHERE titular_user_id = u AND sub_index = 0 AND left(qard_number, 14) = left(n, 14)))
  ) THEN
    RAISE EXCEPTION 'Tarjeta no encontrada';
  END IF;
  IF _address IS NULL OR jsonb_typeof(_address) <> 'object' THEN
    RAISE EXCEPTION 'Domicilio inválido';
  END IF;
  FOREACH k IN ARRAY ARRAY['calle','numero','colonia','cp','municipio','estado'] LOOP
    IF length(btrim(coalesce(_address->>k, ''))) NOT BETWEEN 1 AND 160 THEN
      RAISE EXCEPTION 'Completa el domicilio';
    END IF;
  END LOOP;
  IF _address->>'cp' !~ '^[0-9]{5}$' THEN
    RAISE EXCEPTION 'Código postal de cinco dígitos';
  END IF;

  v_calle := btrim(_address->>'calle');
  v_numero := btrim(_address->>'numero');
  v_colonia := btrim(_address->>'colonia');
  v_cp := _address->>'cp';
  v_municipio := btrim(_address->>'municipio');
  v_estado := btrim(_address->>'estado');
  is_principal := (right(n, 2) = '00');

  SELECT * INTO prev FROM public.qard_domicilios WHERE owner_id = u AND qard_number = n;

  addr_changed := (prev.id IS NULL) OR (
    (prev.calle, prev.numero, prev.colonia, prev.cp, prev.municipio, prev.estado)
    IS DISTINCT FROM (v_calle, v_numero, v_colonia, v_cp, v_municipio, v_estado)
  );

  IF prev.id IS NOT NULL AND NOT addr_changed THEN
    RETURN to_jsonb(prev);
  END IF;

  IF is_principal THEN
    -- Principal is exempt from 30x30 (always standard 3x3)
    INSERT INTO public.qard_domicilios(
      owner_id, qard_number, calle, numero, colonia, cp, municipio, estado,
      version, progress, status, verified_at,
      address_declared_at, liveness_approved_at,
      is_30x30_protocol, protocol_started_at,
      days_completed_30x30, witnesses_validated_30x30,
      witnesses_required, days_required
    ) VALUES (
      u, n, v_calle, v_numero, v_colonia, v_cp, v_municipio, v_estado,
      1, 1, 'pending', NULL,
      now(), NULL,
      false, NULL,
      0, 0,
      3, 3
    )
    ON CONFLICT (owner_id, qard_number) DO UPDATE SET
      calle = excluded.calle,
      numero = excluded.numero,
      colonia = excluded.colonia,
      cp = excluded.cp,
      municipio = excluded.municipio,
      estado = excluded.estado,
      version = qard_domicilios.version + 1,
      progress = 1,
      status = 'pending',
      verified_at = NULL,
      address_declared_at = now(),
      liveness_approved_at = NULL,
      is_30x30_protocol = false,
      protocol_started_at = NULL,
      days_completed_30x30 = 0,
      witnesses_validated_30x30 = 0,
      witnesses_required = 3,
      days_required = 3,
      updated_at = now();

    SELECT * INTO a FROM public.qard_domicilios WHERE owner_id = u AND qard_number = n;

    -- Propagate Principal address change to all child cards
    IF prev.id IS NOT NULL THEN
      -- Children matching Principal's previous address inherit the new address and restart standard 3x3
      UPDATE public.qard_domicilios
      SET
        calle = v_calle,
        numero = v_numero,
        colonia = v_colonia,
        cp = v_cp,
        municipio = v_municipio,
        estado = v_estado,
        version = version + 1,
        progress = 1,
        status = 'pending',
        verified_at = NULL,
        address_declared_at = now(),
        liveness_approved_at = NULL,
        inherited_from_version = a.version,
        is_30x30_protocol = false,
        protocol_started_at = NULL,
        days_completed_30x30 = 0,
        witnesses_validated_30x30 = 0,
        witnesses_required = 3,
        days_required = 3,
        updated_at = now()
      WHERE owner_id = u
        AND right(qard_number, 2) <> '00'
        AND (calle, numero, colonia, cp, municipio, estado)
            IS NOT DISTINCT FROM (prev.calle, prev.numero, prev.colonia, prev.cp, prev.municipio, prev.estado);

      -- Children that already diverged to a different address restart under strict 30x30
      UPDATE public.qard_domicilios
      SET
        version = version + 1,
        progress = 1,
        status = 'pending',
        verified_at = NULL,
        liveness_approved_at = NULL,
        is_30x30_protocol = true,
        protocol_started_at = now(),
        days_completed_30x30 = 0,
        witnesses_validated_30x30 = 0,
        witnesses_required = 30,
        days_required = 30,
        updated_at = now()
      WHERE owner_id = u
        AND right(qard_number, 2) <> '00'
        AND (calle, numero, colonia, cp, municipio, estado)
            IS DISTINCT FROM (v_calle, v_numero, v_colonia, v_cp, v_municipio, v_estado);
    END IF;
  ELSE
    -- Child card: changing address after having inherited / level >= 2 (or already in 30x30) activates strict 30x30
    activate_30x30 := (prev.id IS NOT NULL) AND (
      prev.progress >= 2
      OR prev.is_30x30_protocol
      OR prev.inheritance_source_qard IS NOT NULL
    );

    INSERT INTO public.qard_domicilios(
      owner_id, qard_number, calle, numero, colonia, cp, municipio, estado,
      version, progress, status, verified_at,
      address_declared_at, liveness_approved_at,
      is_30x30_protocol, protocol_started_at,
      days_completed_30x30, witnesses_validated_30x30,
      witnesses_required, days_required
    ) VALUES (
      u, n, v_calle, v_numero, v_colonia, v_cp, v_municipio, v_estado,
      1, 1, 'pending', NULL,
      now(), NULL,
      false, NULL,
      0, 0,
      3, 3
    )
    ON CONFLICT (owner_id, qard_number) DO UPDATE SET
      calle = excluded.calle,
      numero = excluded.numero,
      colonia = excluded.colonia,
      cp = excluded.cp,
      municipio = excluded.municipio,
      estado = excluded.estado,
      version = qard_domicilios.version + 1,
      progress = 1,
      status = 'pending',
      verified_at = NULL,
      address_declared_at = now(),
      liveness_approved_at = NULL,
      is_30x30_protocol = activate_30x30,
      protocol_started_at = CASE WHEN activate_30x30 THEN now() ELSE NULL END,
      days_completed_30x30 = 0,
      witnesses_validated_30x30 = 0,
      witnesses_required = CASE WHEN activate_30x30 THEN 30 ELSE 3 END,
      days_required = CASE WHEN activate_30x30 THEN 30 ELSE 3 END,
      updated_at = now();

    SELECT * INTO a FROM public.qard_domicilios WHERE owner_id = u AND qard_number = n;
  END IF;

  RETURN to_jsonb(a);
END;
$function$;

-- 7. Certificate source RPC (strictly non-financial: no balances, no movements, no financial fields)
CREATE OR REPLACE FUNCTION qard_private.qard_certificado_domicilio_fuente(_qard text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  u uuid := auth.uid();
  n text := regexp_replace(coalesce(_qard, ''), '[^0-9]', '', 'g');
  s public.qard_sub_qr;
  a public.qard_domicilios;
  holder text;
  sub_idx integer;
BEGIN
  IF u IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'Inicia sesión';
  END IF;

  SELECT * INTO s FROM public.qard_sub_qr WHERE titular_user_id = u AND qard_number = n;

  IF s.id IS NULL AND NOT (
    right(n, 2) = '10'
    AND EXISTS (SELECT 1 FROM public.qard_sub_qr WHERE titular_user_id = u AND sub_index = 0 AND left(qard_number, 14) = left(n, 14))
  ) THEN
    RAISE EXCEPTION 'Tarjeta no encontrada';
  END IF;

  sub_idx := coalesce(s.sub_index, 10);

  IF sub_idx >= 11 AND length(btrim(coalesce(s.nombre_completo, ''))) > 0 THEN
    holder := btrim(s.nombre_completo);
  ELSE
    SELECT NULLIF(btrim(nombre_completo), '') INTO holder FROM public.qard_identidad WHERE user_id = u;
    IF holder IS NULL THEN
      SELECT NULLIF(btrim(nombre), '') INTO holder FROM public.profiles WHERE user_id = u;
    END IF;
  END IF;

  SELECT * INTO a FROM public.qard_domicilios WHERE owner_id = u AND qard_number = n;

  IF a.id IS NULL OR a.progress < 1 THEN
    RAISE EXCEPTION 'Registra tu domicilio primero';
  END IF;

  RETURN jsonb_build_object(
    'card_id', s.id,
    'qard_number', n,
    'sub_index', sub_idx,
    'is_principal', (sub_idx = 0),
    'holder_name', coalesce(holder, 'Titular TodoCerca'),
    'issued_at', now(),
    'address', to_jsonb(a)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.qard_certificado_domicilio_fuente(_qard text)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$ SELECT qard_private.qard_certificado_domicilio_fuente(_qard) $$;

REVOKE ALL ON FUNCTION public.qard_certificado_domicilio_fuente(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qard_certificado_domicilio_fuente(text) TO authenticated;

-- 8. Public verification RPC for /verificar/domicilio/[hash] (strictly non-PII: only municipio and estado)
CREATE OR REPLACE FUNCTION qard_private.qard_certificado_domicilio_verificar(_hash text)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT coalesce(
    (
      SELECT jsonb_build_object(
        'found', true,
        'issued_at', c.issued_at,
        'verification_level', c.verification_level,
        'hash_sha256', c.hash_sha256,
        'verification_token', c.verification_token,
        'municipio', c.municipio,
        'estado', c.estado,
        'is_inherited', (c.inheritance_source IS NOT NULL),
        'is_30x30_protocol', c.is_30x30_protocol,
        'days_remaining_30x30', c.days_remaining_30x30,
        'days_completed_30x30', c.days_completed_30x30,
        'witnesses_validated_30x30', c.witnesses_validated_30x30,
        'address_changed', (c.domicilio_id IS NOT NULL AND (a.id IS NULL OR a.version <> c.domicilio_version)),
        'current_level', CASE
          WHEN c.domicilio_id IS NULL THEN c.verification_level
          WHEN a.id IS NOT NULL AND a.version = c.domicilio_version THEN a.progress
          ELSE 0
        END
      )
      FROM public.address_certificates c
      LEFT JOIN public.qard_domicilios a ON a.id = c.domicilio_id
      WHERE (c.verification_token = _hash OR c.hash_sha256 = _hash)
        AND _hash ~ '^[a-f0-9]{64}$'
      LIMIT 1
    ),
    '{"found":false}'::jsonb
  );
$function$;

CREATE OR REPLACE FUNCTION public.qard_certificado_domicilio_verificar(_hash text)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$ SELECT qard_private.qard_certificado_domicilio_verificar(_hash) $$;

REVOKE ALL ON FUNCTION public.qard_certificado_domicilio_verificar(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qard_certificado_domicilio_verificar(text) TO anon, authenticated;
