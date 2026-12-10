-- helper: true when the statement comes straight from the app (not a server/definer function)
CREATE OR REPLACE FUNCTION public.sec_is_client() RETURNS boolean LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT current_user IN ('authenticated','anon');
$$;

-- 1. lock consecutive_number (admin authority)
CREATE OR REPLACE FUNCTION public.sec_profiles_lock_number() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF public.sec_is_client() THEN
    IF TG_OP = 'UPDATE' AND NEW.consecutive_number IS DISTINCT FROM OLD.consecutive_number THEN
      NEW.consecutive_number := OLD.consecutive_number;
    ELSIF TG_OP = 'INSERT' AND NEW.consecutive_number = 1 THEN
      RAISE EXCEPTION 'No autorizado';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_sec_profiles_lock_number ON public.profiles;
CREATE TRIGGER trg_sec_profiles_lock_number BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.sec_profiles_lock_number();

-- 2. verification codes: server only
DROP POLICY IF EXISTS "Users can insert their own verification codes" ON public.device_verification_codes;
DROP POLICY IF EXISTS "Users can update their own verification codes" ON public.device_verification_codes;

-- 3. citas start pending
DROP POLICY IF EXISTS "Usuarios pueden crear citas" ON public.citas;
CREATE POLICY "Usuarios pueden crear citas" ON public.citas FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND estado = 'pendiente'
    AND EXISTS (SELECT 1 FROM public.proveedores p WHERE p.id = citas.proveedor_id)
    AND (cliente_user_id IS NULL OR cliente_user_id = auth.uid()));

-- 4. identity rows start unverified
DROP POLICY IF EXISTS qard_identidad_insert_own ON public.qard_identidad;
CREATE POLICY qard_identidad_insert_own ON public.qard_identidad FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND estado = 'inactive' AND moral_estado IS NULL
    AND COALESCE(verification_level,0) = 0 AND phone_verified = false AND email_verified = false
    AND verificamex_curp_validated = false AND verificamex_ine_validated = false AND verified_at IS NULL);

-- 5. driver self-assignment limited to own company
CREATE OR REPLACE FUNCTION public.sec_asignacion_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_prov uuid; v_owner boolean;
BEGIN
  IF current_setting('request.jwt.claim.role', true) = 'service_role' OR auth.uid() IS NULL THEN RETURN NEW; END IF;
  SELECT proveedor_id INTO v_prov FROM public.choferes_empresa WHERE id = NEW.chofer_id;
  IF NEW.producto_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.productos WHERE id = NEW.producto_id AND proveedor_id = v_prov) THEN
    RAISE EXCEPTION 'La ruta no pertenece a tu empresa';
  END IF;
  IF NEW.unidad_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.unidades_empresa WHERE id = NEW.unidad_id AND proveedor_id = v_prov) THEN
    RAISE EXCEPTION 'La unidad no pertenece a tu empresa';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_sec_asignacion_guard ON public.asignaciones_chofer;
CREATE TRIGGER trg_sec_asignacion_guard BEFORE INSERT OR UPDATE ON public.asignaciones_chofer FOR EACH ROW EXECUTE FUNCTION public.sec_asignacion_guard();

-- 6. vehicles cannot self-verify
CREATE OR REPLACE FUNCTION public.sec_unidad_verified_lock() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF public.sec_is_client() AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN NEW.is_verified := false;
    ELSIF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN NEW.is_verified := OLD.is_verified; END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_sec_unidad_verified_lock ON public.unidades_empresa;
CREATE TRIGGER trg_sec_unidad_verified_lock BEFORE INSERT OR UPDATE ON public.unidades_empresa FOR EACH ROW EXECUTE FUNCTION public.sec_unidad_verified_lock();

-- 7. settlements read-only for parties
DO $$ DECLARE q text; BEGIN
  SELECT qual INTO q FROM pg_policies WHERE schemaname='public' AND tablename='cortes_transporte' AND policyname='Concesionario ve cortes de sus contratos';
  IF q IS NOT NULL THEN
    DROP POLICY "Concesionario ve cortes de sus contratos" ON public.cortes_transporte;
    EXECUTE format('CREATE POLICY "Concesionario ve cortes de sus contratos" ON public.cortes_transporte FOR SELECT USING (%s)', q);
  END IF;
  SELECT qual INTO q FROM pg_policies WHERE schemaname='public' AND tablename='cortes_transporte' AND policyname='Empresa ve cortes de sus contratos';
  IF q IS NOT NULL THEN
    DROP POLICY "Empresa ve cortes de sus contratos" ON public.cortes_transporte;
    EXECUTE format('CREATE POLICY "Empresa ve cortes de sus contratos" ON public.cortes_transporte FOR SELECT USING (%s)', q);
  END IF;
END $$;

-- 8. passes only through paid functions
CREATE OR REPLACE FUNCTION public.sec_ev_pases_no_client_insert() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF public.sec_is_client() THEN RAISE EXCEPTION 'Los pases se generan desde el cobro de pases'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_sec_ev_pases_no_client_insert ON public.ev_pases;
CREATE TRIGGER trg_sec_ev_pases_no_client_insert BEFORE INSERT ON public.ev_pases FOR EACH ROW EXECUTE FUNCTION public.sec_ev_pases_no_client_insert();

-- 9. events need a paid slot
CREATE OR REPLACE FUNCTION public.sec_ev_evento_slot() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.lugar_id IS NOT DISTINCT FROM OLD.lugar_id AND NOT (NEW.estado = 'active' AND OLD.estado IS DISTINCT FROM 'active') THEN RETURN NEW; END IF;
  IF NEW.lugar_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.ev_slots s WHERE s.lugar_id = NEW.lugar_id AND s.owner_id = NEW.owner_id AND s.estado = 'active' AND s.vence_en > now()) THEN
    RAISE EXCEPTION 'Este lugar no tiene slot pagado';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_sec_ev_evento_slot ON public.ev_eventos;
CREATE TRIGGER trg_sec_ev_evento_slot BEFORE INSERT OR UPDATE ON public.ev_eventos FOR EACH ROW EXECUTE FUNCTION public.sec_ev_evento_slot();

-- 10. payout fields server-only
CREATE OR REPLACE FUNCTION public.sec_cuenta_conectada_lock() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF public.sec_is_client() AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.stripe_account_id := NULL; NEW.pagos_habilitados := false; NEW.transferencias_habilitadas := false;
      NEW.estado_stripe := 'pending'; NEW.info_bancaria := NULL; NEW.requisitos_pendientes := NULL;
    ELSE
      NEW.stripe_account_id := OLD.stripe_account_id; NEW.pagos_habilitados := OLD.pagos_habilitados;
      NEW.transferencias_habilitadas := OLD.transferencias_habilitadas; NEW.estado_stripe := OLD.estado_stripe;
      NEW.info_bancaria := OLD.info_bancaria; NEW.requisitos_pendientes := OLD.requisitos_pendientes;
      NEW.concesionario_id := OLD.concesionario_id;
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_sec_cuenta_conectada_lock ON public.cuentas_conectadas;
CREATE TRIGGER trg_sec_cuenta_conectada_lock BEFORE INSERT OR UPDATE ON public.cuentas_conectadas FOR EACH ROW EXECUTE FUNCTION public.sec_cuenta_conectada_lock();

-- 11. contracts accepted only by the counterpart
CREATE OR REPLACE FUNCTION public.sec_contrato_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE es_empresa boolean; es_conc boolean;
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN RETURN NEW; END IF;
  es_empresa := EXISTS (SELECT 1 FROM public.empresas_transporte e WHERE e.id = NEW.empresa_id AND e.user_id = auth.uid());
  es_conc := EXISTS (SELECT 1 FROM public.proveedores p WHERE p.id = NEW.concesionario_id AND p.user_id = auth.uid());
  IF TG_OP = 'INSERT' THEN
    NEW.estado := 'pendiente'; NEW.is_active := false;
    NEW.iniciado_por := CASE WHEN es_conc THEN 'concesionario' ELSE 'empresa' END;
    RETURN NEW;
  END IF;
  NEW.iniciado_por := OLD.iniciado_por; NEW.empresa_id := OLD.empresa_id; NEW.concesionario_id := OLD.concesionario_id;
  IF (NEW.estado = 'aceptado' AND OLD.estado IS DISTINCT FROM 'aceptado') OR (NEW.is_active AND NOT COALESCE(OLD.is_active,false)) THEN
    IF NOT ((OLD.iniciado_por = 'concesionario' AND es_empresa) OR (OLD.iniciado_por = 'empresa' AND es_conc)) THEN
      RAISE EXCEPTION 'Solo la otra parte puede aceptar el contrato';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_sec_contrato_guard ON public.contratos_transporte;
CREATE TRIGGER trg_sec_contrato_guard BEFORE INSERT OR UPDATE ON public.contratos_transporte FOR EACH ROW EXECUTE FUNCTION public.sec_contrato_guard();

-- 12. owner checks must reject anonymous callers
CREATE OR REPLACE FUNCTION public.rpc_producto_set_geocercas_cobro(_producto_id uuid, _sentido text, _zonas jsonb)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_owner uuid; v_zona jsonb; v_orden int := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF _sentido NOT IN ('ida','vuelta') THEN RAISE EXCEPTION 'sentido invalido: %', _sentido; END IF;
  SELECT pr.user_id INTO v_owner FROM public.productos p JOIN public.proveedores pr ON pr.id = p.proveedor_id WHERE p.id = _producto_id;
  IF v_owner IS NULL OR v_owner IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  DELETE FROM public.unidad_geocercas_cobro WHERE producto_id = _producto_id AND sentido = _sentido;
  FOR v_zona IN SELECT * FROM jsonb_array_elements(COALESCE(_zonas, '[]'::jsonb)) LOOP
    INSERT INTO public.unidad_geocercas_cobro (producto_id, sentido, orden, nombre, lat, lng, radio_m, precio_mxn)
    VALUES (_producto_id, _sentido, v_orden,
      COALESCE(NULLIF(btrim(v_zona->>'nombre'), ''), 'Zona ' || (v_orden+1)::text),
      (v_zona->>'lat')::numeric, (v_zona->>'lng')::numeric,
      GREATEST(50, LEAST(99999, COALESCE((v_zona->>'radio_m')::int, 200))),
      GREATEST(0, COALESCE((v_zona->>'precio_mxn')::numeric, 0)));
    v_orden := v_orden + 1;
  END LOOP;
END; $function$;

CREATE OR REPLACE FUNCTION public.rpc_route_set_paradas(_producto_id uuid, _paradas jsonb)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_owner uuid; v_p jsonb; v_count int := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autorizado'; END IF;
  SELECT pr.user_id INTO v_owner FROM public.productos p JOIN public.proveedores pr ON pr.id = p.proveedor_id WHERE p.id = _producto_id;
  IF v_owner IS NULL OR v_owner IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  DELETE FROM public.route_paradas WHERE producto_id = _producto_id;
  FOR v_p IN SELECT * FROM jsonb_array_elements(COALESCE(_paradas, '[]'::jsonb)) LOOP
    INSERT INTO public.route_paradas(producto_id, orden, nombre, lat, lng, radio_m)
    VALUES (_producto_id, COALESCE((v_p->>'orden')::int, v_count),
      COALESCE(NULLIF(btrim(v_p->>'nombre'),''), 'Parada ' || (v_count+1)::text),
      (v_p->>'lat')::numeric, (v_p->>'lng')::numeric,
      GREATEST(50, LEAST(99999, COALESCE((v_p->>'radio_m')::int, 200))));
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END; $function$;
REVOKE EXECUTE ON FUNCTION public.rpc_producto_set_geocercas_cobro(uuid,text,jsonb) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.rpc_route_set_paradas(uuid,jsonb) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.rpc_producto_set_geocercas_cobro(uuid,text,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_route_set_paradas(uuid,jsonb) TO authenticated;

-- 13. contacts: only edit your own list
CREATE OR REPLACE FUNCTION public.add_bidirectional_contact(p_contact_user_id uuid, p_nickname text DEFAULT NULL::text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_me uuid := auth.uid();
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Usuario no autenticado'; END IF;
  IF v_me = p_contact_user_id THEN RAISE EXCEPTION 'No puedes agregarte a ti mismo'; END IF;
  INSERT INTO user_contacts (user_id, contact_user_id, nickname, is_sos_trusted)
  VALUES (v_me, p_contact_user_id, p_nickname, true)
  ON CONFLICT (user_id, contact_user_id) DO UPDATE SET is_sos_trusted = true;
  RETURN true;
END; $function$;

CREATE OR REPLACE FUNCTION public.add_contact_by_phone(phone_param text)
 RETURNS TABLE(user_id uuid, apodo text, nombre text, blocked boolean) LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE _me uuid := auth.uid(); _target uuid; _apodo text; _nombre text; _blocked boolean := false;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT p.user_id, p.apodo, p.nombre INTO _target, _apodo, _nombre FROM public.profiles p
  WHERE public.normalize_phone(phone_param) <> ''
    AND (public.normalize_phone(p.telefono) = public.normalize_phone(phone_param) OR public.normalize_phone(p.phone) = public.normalize_phone(phone_param))
  LIMIT 1;
  IF _target IS NULL THEN RAISE EXCEPTION 'user_not_found'; END IF;
  IF _target = _me THEN RAISE EXCEPTION 'cannot_add_self'; END IF;
  INSERT INTO public.user_contacts (user_id, contact_user_id) VALUES (_me, _target) ON CONFLICT DO NOTHING;
  SELECT uc.blocked INTO _blocked FROM public.user_contacts uc WHERE uc.user_id = _me AND uc.contact_user_id = _target;
  RETURN QUERY SELECT _target, _apodo, _nombre, COALESCE(_blocked, false);
END; $function$;

-- 14/15. own-account only reads
CREATE OR REPLACE FUNCTION public.qard_entradas_mes(_user_id uuid)
 RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT CASE WHEN auth.uid() IS NOT NULL AND auth.uid() IS DISTINCT FROM _user_id AND NOT public.is_admin() THEN NULL::numeric ELSE
  COALESCE((SELECT SUM(m.monto_mxn) FROM public.qard_movimientos m
    WHERE m.titular_user_id = _user_id AND m.tipo IN ('recarga','transferencia_p2p_in')
      AND (m.created_at AT TIME ZONE 'America/Hermosillo') >= date_trunc('month', (now() AT TIME ZONE 'America/Hermosillo'))), 0)::numeric
  + COALESCE((SELECT SUM(GREATEST(COALESCE(m.neto_comercio_mxn, m.monto_mxn), 0)) FROM public.qard_movimientos m
    WHERE m.comercio_user_id = _user_id AND m.tipo = 'cobro_comercio'
      AND (m.created_at AT TIME ZONE 'America/Hermosillo') >= date_trunc('month', (now() AT TIME ZONE 'America/Hermosillo'))), 0)::numeric END;
$function$;

CREATE OR REPLACE FUNCTION public.cuenta_esta_bloqueada(_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT CASE WHEN auth.uid() IS NOT NULL AND auth.uid() IS DISTINCT FROM _user_id AND NOT public.is_admin() THEN false
  ELSE COALESCE((SELECT cuenta_bloqueada FROM public.profiles WHERE user_id = _user_id), false) END
$function$;
REVOKE EXECUTE ON FUNCTION public.cuenta_esta_bloqueada(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.qard_entradas_mes(uuid) FROM anon;

-- 16. changing a private route link revokes earlier passengers
CREATE OR REPLACE FUNCTION public.sec_route_token_revoke() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.invite_token IS DISTINCT FROM OLD.invite_token THEN
    DELETE FROM public.route_passenger_access WHERE producto_id = NEW.id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_sec_route_token_revoke ON public.productos;
CREATE TRIGGER trg_sec_route_token_revoke AFTER UPDATE OF invite_token ON public.productos FOR EACH ROW EXECUTE FUNCTION public.sec_route_token_revoke();

-- 17. server-side admin PIN for route approval
ALTER TABLE public.admin_pin ADD COLUMN IF NOT EXISTS verificado_hasta timestamptz;
CREATE OR REPLACE FUNCTION public.admin_pin_verify(_pin text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions' AS $function$
DECLARE _uid UUID := auth.uid(); _row public.admin_pin%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'No autenticado'); END IF;
  SELECT * INTO _row FROM public.admin_pin WHERE user_id = _uid;
  IF _row.user_id IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'No hay PIN configurado'); END IF;
  IF _row.bloqueado_hasta IS NOT NULL AND _row.bloqueado_hasta > now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Espera unos minutos.', 'bloqueado_hasta', _row.bloqueado_hasta);
  END IF;
  IF extensions.crypt(_pin, _row.pin_hash) = _row.pin_hash THEN
    UPDATE public.admin_pin SET intentos_fallidos = 0, bloqueado_hasta = NULL, verificado_hasta = now() + interval '8 hours' WHERE user_id = _uid;
    RETURN jsonb_build_object('ok', true);
  END IF;
  UPDATE public.admin_pin SET intentos_fallidos = _row.intentos_fallidos + 1,
    bloqueado_hasta = CASE WHEN _row.intentos_fallidos + 1 >= 5 THEN now() + interval '10 minutes' ELSE NULL END
  WHERE user_id = _uid;
  RETURN jsonb_build_object('ok', false, 'error', 'PIN incorrecto', 'intentos', _row.intentos_fallidos + 1);
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_approve_ruta_maestra(_id uuid, _nombre_final text DEFAULT NULL::text)
 RETURNS rutas_foraneas_maestras LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE _row public.rutas_foraneas_maestras;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Solo el administrador puede aprobar rutas maestras'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_pin WHERE user_id = auth.uid() AND verificado_hasta > now()) THEN
    RAISE EXCEPTION 'Confirma tu PIN de administrador para aprobar';
  END IF;
  UPDATE public.rutas_foraneas_maestras
  SET nombre = COALESCE(NULLIF(btrim(_nombre_final), ''), nombre), estado = 'approved',
      approved_by = auth.uid(), approved_at = now(), rechazo_motivo = NULL
  WHERE id = _id RETURNING * INTO _row;
  IF _row.id IS NULL THEN RAISE EXCEPTION 'Ruta maestra no encontrada'; END IF;
  RETURN _row;
END; $function$;

-- 18. phone lookup: names only for signed-in callers
CREATE OR REPLACE FUNCTION public.find_user_by_phone(phone_param text)
 RETURNS TABLE(user_id uuid, apodo text, nombre text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT p.user_id,
    CASE WHEN auth.uid() IS NOT NULL OR current_setting('request.jwt.claim.role', true) = 'service_role' THEN p.apodo END,
    CASE WHEN auth.uid() IS NOT NULL OR current_setting('request.jwt.claim.role', true) = 'service_role' THEN p.nombre END
  FROM public.profiles p
  WHERE public.normalize_phone(phone_param) <> ''
    AND (public.normalize_phone(p.telefono) = public.normalize_phone(phone_param) OR public.normalize_phone(p.phone) = public.normalize_phone(phone_param))
  LIMIT 1;
$function$;

-- 19. server-only log tables; orders belong to the orderer
DROP POLICY IF EXISTS "Sistema registra fraudes" ON public.intentos_fraude;
DROP POLICY IF EXISTS "Sistema inserta logs" ON public.logs_validacion_qr;
DROP POLICY IF EXISTS "Sistema inserta validaciones" ON public.validaciones_transporte_personal;
DROP POLICY IF EXISTS "Sistema puede insertar audit logs" ON public.audit_log_verificacion;
DROP POLICY IF EXISTS "Todos pueden crear pedidos" ON public.pedidos;
CREATE POLICY "Clientes crean sus pedidos" ON public.pedidos FOR INSERT TO anon, authenticated
  WITH CHECK ((cliente_user_id IS NULL OR cliente_user_id = auth.uid()) AND estado = 'pendiente'
    AND pagado = false AND preparado = false AND entregado = false AND impreso = false AND exported_at IS NULL
    AND EXISTS (SELECT 1 FROM public.proveedores pr WHERE pr.id = pedidos.proveedor_id));

-- 20. uploads into your own folder
DROP POLICY IF EXISTS "Authenticated users can upload listing photos" ON storage.objects;
CREATE POLICY "Authenticated users can upload listing photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'listing-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Authenticated users can upload product photos" ON storage.objects;
CREATE POLICY "Authenticated users can upload product photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-photos' AND EXISTS (
    SELECT 1 FROM public.proveedores pr WHERE pr.user_id = auth.uid() AND pr.id::text = (storage.foldername(name))[1]));