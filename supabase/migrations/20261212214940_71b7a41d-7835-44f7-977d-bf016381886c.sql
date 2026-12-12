CREATE TABLE public.marketplace_provider_verifications (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tipo_persona text NOT NULL CHECK (tipo_persona IN ('moral', 'fisica')),
  efirma_rfc text NOT NULL,
  efirma_nombre text NOT NULL,
  efirma_vence timestamptz NOT NULL,
  razon_social text,
  representante_nombre text NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.marketplace_provider_verifications TO authenticated;
GRANT ALL ON public.marketplace_provider_verifications TO service_role;
ALTER TABLE public.marketplace_provider_verifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can read their Marketplace verification"
ON public.marketplace_provider_verifications FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.marketplace_registrar_efirma(
  _rfc text,
  _tipo text,
  _razon_social text,
  _representante text,
  _vence timestamptz
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.qard_identidad
    WHERE user_id = _uid
      AND verification_level >= 2
      AND verificamex_curp_validated = true
      AND verificamex_ine_validated = true
  ) THEN
    RAISE EXCEPTION 'Primero confirma tu CURP y tu INE';
  END IF;
  IF _tipo NOT IN ('moral', 'fisica') THEN RAISE EXCEPTION 'Tipo de persona inválido'; END IF;
  _rfc := upper(trim(_rfc));
  IF (_tipo = 'moral' AND _rfc !~ '^[A-ZÑ&]{3}\d{6}[A-Z0-9]{3}$')
     OR (_tipo = 'fisica' AND _rfc !~ '^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$') THEN
    RAISE EXCEPTION 'RFC inválido';
  END IF;
  IF _vence < now() - interval '60 days' THEN RAISE EXCEPTION 'e.firma vencida'; END IF;
  IF length(trim(_representante)) < 3 OR length(trim(_representante)) > 240 THEN
    RAISE EXCEPTION 'Nombre del titular inválido';
  END IF;
  IF _tipo = 'moral' AND length(trim(coalesce(_razon_social, ''))) < 3 THEN
    RAISE EXCEPTION 'No se pudo identificar la razón social';
  END IF;

  INSERT INTO public.marketplace_provider_verifications (
    user_id, tipo_persona, efirma_rfc, efirma_nombre, efirma_vence,
    razon_social, representante_nombre, verified_at, updated_at
  ) VALUES (
    _uid, _tipo, _rfc, trim(_representante), _vence,
    nullif(trim(_razon_social), ''), trim(_representante), now(), now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    tipo_persona = EXCLUDED.tipo_persona,
    efirma_rfc = EXCLUDED.efirma_rfc,
    efirma_nombre = EXCLUDED.efirma_nombre,
    efirma_vence = EXCLUDED.efirma_vence,
    razon_social = EXCLUDED.razon_social,
    representante_nombre = EXCLUDED.representante_nombre,
    verified_at = now(),
    updated_at = now();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.marketplace_registrar_efirma(text, text, text, text, timestamptz) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.marketplace_registrar_efirma(text, text, text, text, timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.marketplace_registrar_proveedor(
  _apodo text,
  _nombre text,
  _telefono text,
  _direccion text,
  _descripcion text,
  _latitud numeric,
  _longitud numeric,
  _productos jsonb,
  _plan_type text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _proveedor_id uuid;
  _producto jsonb;
  _categoria_id uuid;
  _categoria_nombre text;
  _max_productos integer;
  _telefono_limpio text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'No autenticado'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.qard_identidad
    WHERE user_id = _uid
      AND verification_level >= 2
      AND verificamex_curp_validated = true
      AND verificamex_ine_validated = true
  ) THEN
    RAISE EXCEPTION 'Confirma tu CURP y tu INE antes de registrarte';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.marketplace_provider_verifications
    WHERE user_id = _uid AND efirma_vence >= now() - interval '60 days'
  ) THEN
    RAISE EXCEPTION 'Coteja tu e.firma antes de registrarte';
  END IF;

  _max_productos := CASE _plan_type WHEN 'basico' THEN 10 WHEN 'plan100' THEN 100 WHEN 'plan500' THEN 500 ELSE NULL END;
  IF _max_productos IS NULL THEN RAISE EXCEPTION 'Plan inválido'; END IF;
  IF _apodo IS NULL OR length(trim(_apodo)) < 2 OR length(trim(_apodo)) > 100 THEN
    RAISE EXCEPTION 'Escribe un alias de 2 a 100 caracteres';
  END IF;
  IF _nombre IS NULL OR length(trim(_nombre)) < 2 OR length(trim(_nombre)) > 180 THEN
    RAISE EXCEPTION 'Escribe el nombre del negocio';
  END IF;
  _telefono_limpio := regexp_replace(coalesce(_telefono, ''), '[^0-9+]', '', 'g');
  IF _telefono_limpio !~ '^\+[0-9]{8,15}$' THEN RAISE EXCEPTION 'Teléfono inválido'; END IF;
  IF _direccion IS NULL OR length(trim(_direccion)) < 5 OR length(trim(_direccion)) > 500 THEN
    RAISE EXCEPTION 'Escribe la dirección del negocio';
  END IF;
  IF _latitud IS NULL OR _longitud IS NULL
     OR abs(_latitud) > 90 OR abs(_longitud) > 180
     OR abs(_latitud) < 0.000001 OR abs(_longitud) < 0.000001 THEN
    RAISE EXCEPTION 'Localiza el negocio en el mapa';
  END IF;
  IF _productos IS NULL OR jsonb_typeof(_productos) <> 'array'
     OR jsonb_array_length(_productos) < 1
     OR jsonb_array_length(_productos) > _max_productos THEN
    RAISE EXCEPTION 'La cantidad de productos no corresponde al plan elegido';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text, 77120));

  SELECT id INTO _proveedor_id FROM public.proveedores WHERE user_id = _uid FOR UPDATE;
  IF _proveedor_id IS NULL THEN
    INSERT INTO public.proveedores (
      user_id, nombre, telefono, business_phone, business_address,
      description, latitude, longitude
    ) VALUES (
      _uid, trim(_nombre), _telefono_limpio, _telefono_limpio, trim(_direccion),
      nullif(trim(coalesce(_descripcion, '')), ''), _latitud, _longitud
    ) RETURNING id INTO _proveedor_id;
  ELSE
    UPDATE public.proveedores SET
      nombre = trim(_nombre), telefono = _telefono_limpio,
      business_phone = _telefono_limpio, business_address = trim(_direccion),
      description = nullif(trim(coalesce(_descripcion, '')), ''),
      latitude = _latitud, longitude = _longitud, updated_at = now()
    WHERE id = _proveedor_id;
  END IF;

  UPDATE public.profiles SET
    apodo = trim(_apodo), role = 'proveedor',
    tipo_proveedor = coalesce(tipo_proveedor, 'otro'), updated_at = now()
  WHERE user_id = _uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'No se encontró tu perfil'; END IF;

  FOR _producto IN SELECT value FROM jsonb_array_elements(_productos)
  LOOP
    IF jsonb_typeof(_producto) <> 'object' THEN RAISE EXCEPTION 'Producto inválido'; END IF;
    IF length(trim(coalesce(_producto->>'nombre', ''))) < 2
       OR length(trim(coalesce(_producto->>'nombre', ''))) > 180
       OR length(trim(coalesce(_producto->>'descripcion', ''))) < 2
       OR length(trim(coalesce(_producto->>'descripcion', ''))) > 4000 THEN
      RAISE EXCEPTION 'Completa el nombre y la descripción de cada producto';
    END IF;
    IF coalesce((_producto->>'precio')::numeric, 0) <= 0 THEN
      RAISE EXCEPTION 'Cada producto debe tener un precio mayor que cero';
    END IF;
    IF coalesce(_producto->>'unit', '') NOT IN ('kg', 'g', 'l', 'ml', 'pz', 'caja') THEN
      RAISE EXCEPTION 'Unidad de producto inválida';
    END IF;
    _categoria_id := (_producto->>'category_id')::uuid;
    SELECT name INTO _categoria_nombre FROM public.product_categories WHERE id = _categoria_id;
    IF _categoria_nombre IS NULL OR _categoria_nombre IN ('Rutas de Transporte', 'Taxi', 'Cosas gratis', 'Cosas Extraviadas') THEN
      RAISE EXCEPTION 'Esa categoría tiene un registro independiente';
    END IF;

    INSERT INTO public.productos (
      proveedor_id, nombre, descripcion, precio, unit, category_id,
      keywords, stock, is_available, is_private
    ) VALUES (
      _proveedor_id, trim(_producto->>'nombre'), trim(_producto->>'descripcion'),
      (_producto->>'precio')::numeric, _producto->>'unit', _categoria_id,
      nullif(trim(coalesce(_producto->>'keywords', '')), ''), 1, true, false
    );
  END LOOP;

  RETURN _proveedor_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.marketplace_registrar_proveedor(text, text, text, text, text, numeric, numeric, jsonb, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.marketplace_registrar_proveedor(text, text, text, text, text, numeric, numeric, jsonb, text) TO authenticated;