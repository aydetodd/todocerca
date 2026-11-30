-- Move trigger functions into qard_private so PostgREST never exposes them as RPCs
CREATE OR REPLACE FUNCTION qard_private.qard_domicilio_herencia_al_crear_hija()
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

CREATE OR REPLACE FUNCTION qard_private.qard_domicilio_herencia_desde_principal()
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

DROP TRIGGER IF EXISTS trg_qard_domicilio_herencia_hija ON public.qard_sub_qr;
CREATE TRIGGER trg_qard_domicilio_herencia_hija
  AFTER INSERT ON public.qard_sub_qr
  FOR EACH ROW EXECUTE FUNCTION qard_private.qard_domicilio_herencia_al_crear_hija();

DROP TRIGGER IF EXISTS trg_qard_domicilio_herencia_desde_principal ON public.qard_domicilios;
CREATE TRIGGER trg_qard_domicilio_herencia_desde_principal
  AFTER INSERT OR UPDATE OF progress, status ON public.qard_domicilios
  FOR EACH ROW EXECUTE FUNCTION qard_private.qard_domicilio_herencia_desde_principal();

DROP FUNCTION IF EXISTS public.qard_domicilio_herencia_al_crear_hija();
DROP FUNCTION IF EXISTS public.qard_domicilio_herencia_desde_principal();

-- Covering indexes for new foreign keys
CREATE INDEX IF NOT EXISTS idx_address_certificates_card_id ON public.address_certificates (card_id);
CREATE INDEX IF NOT EXISTS idx_address_certificates_domicilio_id ON public.address_certificates (domicilio_id);
CREATE INDEX IF NOT EXISTS idx_address_certificates_inheritance_source ON public.address_certificates (inheritance_source);
CREATE INDEX IF NOT EXISTS idx_qard_domicilios_inheritance_source_card_id ON public.qard_domicilios (inheritance_source_card_id);
