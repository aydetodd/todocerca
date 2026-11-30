CREATE TABLE IF NOT EXISTS public.terminal_chofer_pausas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  chofer_id uuid NOT NULL REFERENCES public.choferes_empresa(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.terminal_chofer_sesiones(id) ON DELETE CASCADE,
  viaje_id uuid REFERENCES public.viajes_realizados(id) ON DELETE SET NULL,
  jornada_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'America/Hermosillo')::date),
  reason text NOT NULL CHECK (reason IN ('break', 'mechanical')),
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.terminal_chofer_pausas FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.terminal_chofer_pausas TO authenticated;
GRANT ALL ON public.terminal_chofer_pausas TO service_role;

ALTER TABLE public.terminal_chofer_pausas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "terminal_chofer_pausas_owner_select" ON public.terminal_chofer_pausas;
CREATE POLICY "terminal_chofer_pausas_owner_select"
  ON public.terminal_chofer_pausas
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

CREATE INDEX IF NOT EXISTS terminal_chofer_pausas_owner_day_idx
  ON public.terminal_chofer_pausas (owner_id, jornada_date, started_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS terminal_chofer_pausas_one_open
  ON public.terminal_chofer_pausas (owner_id)
  WHERE ended_at IS NULL;

DROP TRIGGER IF EXISTS trg_terminal_chofer_pausas_updated ON public.terminal_chofer_pausas;
CREATE TRIGGER trg_terminal_chofer_pausas_updated
  BEFORE UPDATE ON public.terminal_chofer_pausas
  FOR EACH ROW EXECUTE FUNCTION terminal_private.touch_updated();

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.terminal_chofer_pausas;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.terminal_chofer_sesiones
  ADD COLUMN IF NOT EXISTS end_reason text;

ALTER TABLE public.terminal_chofer_sesiones
  DROP CONSTRAINT IF EXISTS terminal_chofer_sesiones_end_reason_check;

ALTER TABLE public.terminal_chofer_sesiones
  ADD CONSTRAINT terminal_chofer_sesiones_end_reason_check
  CHECK (end_reason IS NULL OR end_reason IN ('break', 'mechanical', 'end_of_shift'));

CREATE OR REPLACE FUNCTION terminal_private.snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'terminal_private'
AS $function$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'America/Hermosillo')::date;
  options jsonb;
  trips jsonb;
  pauses jsonb;
  sess jsonb;
  assignment_notice text;
BEGIN
  IF uid IS NULL OR COALESCE(auth.jwt()->>'is_anonymous','false')='true' OR public.cuenta_esta_bloqueada(uid) THEN
    RAISE EXCEPTION 'unauthorized';
  END IF;
  assignment_notice := terminal_private.sync_assignment(uid);
  SELECT to_jsonb(s) INTO sess FROM terminal_chofer_sesiones s WHERE s.owner_id=uid AND s.ended_at IS NULL;
  SELECT COALESCE(jsonb_agg(x ORDER BY x.route_name, x.chofer_id),'[]'::jsonb) INTO options FROM (
    SELECT a.id AS assignment_id, c.id AS chofer_id, c.nombre AS driver_name, c.transport_type,
      pr.nombre AS business_name, p.id AS producto_id, p.nombre AS route_name, p.route_type,
      u.id AS unidad_id, u.nombre AS unit_name, u.numero_economico, u.descripcion, u.marca, u.modelo, u.placas,
      (p.id = a.producto_id) AS is_assigned,
      p.route_origin_lat, p.route_origin_lng, p.route_destination_lat, p.route_destination_lng
    FROM choferes_empresa c
    JOIN LATERAL (
      SELECT aa.* FROM asignaciones_chofer aa
      WHERE aa.chofer_id = c.id AND aa.fecha <= today
      ORDER BY aa.fecha DESC, aa.created_at DESC, aa.id LIMIT 1
    ) a ON true
    JOIN unidades_empresa u ON u.id = CASE WHEN (sess->>'chofer_id')::uuid = c.id THEN (sess->>'unidad_id')::uuid ELSE a.unidad_id END
    JOIN proveedores pr ON pr.id = c.proveedor_id
    JOIN productos p ON p.proveedor_id = c.proveedor_id
    WHERE c.user_id = uid AND c.is_active AND u.is_active
      AND c.proveedor_id = u.proveedor_id AND u.transport_type = c.transport_type
      AND ((p.is_available AND p.is_mobile) OR p.id = (sess->>'producto_id')::uuid)
      AND ((c.transport_type='publico' AND p.route_type IN ('urbana','publica'))
        OR (c.transport_type='foraneo' AND p.route_type='foranea')
        OR (c.transport_type='taxi_colectivo' AND p.route_type='taxi_colectivo'))
  ) x;
  SELECT COALESCE(jsonb_agg(x ORDER BY x.numero_viaje DESC, x.inicio_at DESC),'[]'::jsonb) INTO trips FROM (
    SELECT v.id, v.numero_viaje, v.estado, v.inicio_at, v.fin_at, v.direccion, v.producto_id, v.session_id,
      v.pasajeros_subidos, v.pasajeros_bajados, v.pasajeros_a_bordo, p.nombre AS route_name, p.route_type,
      (SELECT count(*) FROM qard_viajes_pasajero qp WHERE qp.viaje_id = v.id) AS digital_count
    FROM viajes_realizados v
    JOIN choferes_empresa c ON c.id = v.chofer_id
    LEFT JOIN productos p ON p.id = v.producto_id
    WHERE c.user_id = uid
      AND v.estado IN ('en_curso','completado')
      AND (v.fecha = today OR (v.estado='en_curso' AND v.session_id = (sess->>'id')::uuid))
      AND c.transport_type IN ('publico','foraneo','taxi_colectivo')
  ) x;
  SELECT COALESCE(jsonb_agg(x ORDER BY x.started_at DESC),'[]'::jsonb) INTO pauses FROM (
    SELECT ps.id, ps.reason, ps.started_at, ps.ended_at, ps.viaje_id
    FROM terminal_chofer_pausas ps
    WHERE ps.owner_id = uid AND (ps.jornada_date = today OR ps.ended_at IS NULL)
  ) x;
  RETURN jsonb_build_object(
    'options', options,
    'session', sess,
    'trips', trips,
    'pauses', pauses,
    'jornada_date', today,
    'assignment_notice', assignment_notice
  );
END $function$;

DROP FUNCTION IF EXISTS public.terminal_chofer_action(text, uuid, text, double precision, double precision, uuid);
DROP FUNCTION IF EXISTS terminal_private.action(text, uuid, text, double precision, double precision, uuid);

CREATE OR REPLACE FUNCTION terminal_private.action(
  _action text,
  _assignment uuid DEFAULT NULL::uuid,
  _direction text DEFAULT 'AB'::text,
  _lat double precision DEFAULT NULL::double precision,
  _lng double precision DEFAULT NULL::double precision,
  _session uuid DEFAULT NULL::uuid,
  _reason text DEFAULT 'end_of_shift'::text
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'terminal_private'
AS $function$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'America/Hermosillo')::date;
  s terminal_chofer_sesiones%ROWTYPE;
  a asignaciones_chofer%ROWTYPE;
  c choferes_empresa%ROWTYPE;
  p productos%ROWTYPE;
  u unidades_empresa%ROWTYPE;
  v viajes_realizados%ROWTYPE;
  n int;
  endlat double precision;
  endlng double precision;
  distance double precision;
  radius double precision;
  stop_reason text := COALESCE(NULLIF(_reason, ''), 'end_of_shift');
  pauses_json jsonb;
  rep jsonb;
BEGIN
  IF uid IS NULL OR COALESCE(auth.jwt()->>'is_anonymous','false')='true' OR public.cuenta_esta_bloqueada(uid) THEN
    RAISE EXCEPTION 'unauthorized';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,761));
  IF _action = 'tick' THEN
    PERFORM terminal_private.sync_assignment(uid);
  END IF;
  SELECT * INTO s FROM terminal_chofer_sesiones WHERE owner_id = uid AND ended_at IS NULL FOR UPDATE;

  IF _action = 'start' THEN
    IF s.id IS NOT NULL THEN RETURN terminal_private.snapshot(); END IF;
    IF _direction NOT IN ('AB','BA') THEN RAISE EXCEPTION 'Recorrido inválido'; END IF;
    SELECT * INTO a FROM asignaciones_chofer WHERE id = _assignment;
    SELECT * INTO c FROM choferes_empresa WHERE id = a.chofer_id AND user_id = uid AND is_active;
    SELECT * INTO p FROM productos WHERE id = a.producto_id;
    SELECT * INTO u FROM unidades_empresa WHERE id = a.unidad_id AND is_active;
    IF c.id IS NULL OR p.id IS NULL OR u.id IS NULL OR a.fecha > today
      OR c.proveedor_id <> u.proveedor_id OR c.transport_type <> u.transport_type
      OR NOT ((c.transport_type='publico' AND p.route_type IN ('urbana','publica'))
        OR (c.transport_type='foraneo' AND p.route_type='foranea')
        OR (c.transport_type='taxi_colectivo' AND p.route_type='taxi_colectivo')) THEN
      RAISE EXCEPTION 'Ruta o unidad no asignada a este chofer';
    END IF;
    IF a.fecha IS DISTINCT FROM (
      SELECT max(current_assignment.fecha) FROM asignaciones_chofer current_assignment
      WHERE current_assignment.chofer_id = c.id AND current_assignment.fecha <= today
    ) THEN
      RAISE EXCEPTION 'Asignación anterior no vigente';
    END IF;
    IF EXISTS(
      SELECT 1 FROM viajes_realizados x
      JOIN choferes_empresa ce ON ce.id = x.chofer_id
      WHERE (ce.user_id = uid OR x.unidad_id = u.id) AND x.estado = 'en_curso'
    ) THEN
      RAISE EXCEPTION 'Ya hay un viaje abierto; ciérralo antes de iniciar la terminal';
    END IF;
    INSERT INTO terminal_chofer_sesiones(owner_id, chofer_id, unidad_id, producto_id, direccion, jornada_date)
    VALUES (uid, c.id, u.id, p.id, _direction, today) RETURNING * INTO s;
    IF EXISTS(SELECT 1 FROM asignaciones_chofer WHERE chofer_id = c.id AND fecha = today) THEN
      UPDATE asignaciones_chofer SET producto_id = p.id, unidad_id = u.id WHERE chofer_id = c.id AND fecha = today;
    ELSE
      INSERT INTO asignaciones_chofer(chofer_id, producto_id, unidad_id, fecha, asignado_por)
      VALUES (c.id, p.id, u.id, today, a.asignado_por);
    END IF;
    UPDATE profiles SET estado='available', route_name=p.nombre, active_route_producto_id=p.id,
      active_chofer_id=c.id, active_unidad_id=u.id, active_transport_type=c.transport_type
    WHERE user_id = uid;
    IF _lat IS NOT NULL AND _lng IS NOT NULL AND abs(_lat) <= 90 AND abs(_lng) <= 180 THEN
      UPDATE proveedor_locations SET latitude=_lat, longitude=_lng, updated_at=now() WHERE user_id = uid;
      IF NOT FOUND THEN INSERT INTO proveedor_locations(user_id, latitude, longitude) VALUES (uid, _lat, _lng); END IF;
    END IF;
    SELECT COALESCE(max(numero_viaje), 0) + 1 INTO n FROM viajes_realizados WHERE chofer_id = c.id AND fecha = today;
    INSERT INTO viajes_realizados(chofer_id, unidad_id, producto_id, fecha, jornada_date, session_id, numero_viaje, inicio_at, inicio_lat, inicio_lng, inicio_manual, estado, direccion)
    VALUES (c.id, u.id, p.id, today, today, s.id, n, now(), _lat, _lng, true, 'en_curso', _direction);

  ELSIF _action IN ('stop','tick','direction') THEN
    IF s.id IS NULL THEN RETURN terminal_private.snapshot(); END IF;
    IF _session IS DISTINCT FROM s.id THEN RAISE EXCEPTION 'La sesión cambió; revisa la terminal'; END IF;
    SELECT * INTO v FROM viajes_realizados WHERE session_id = s.id AND estado = 'en_curso' ORDER BY inicio_at DESC LIMIT 1 FOR UPDATE;
    SELECT * INTO p FROM productos WHERE id = s.producto_id;
    SELECT * INTO u FROM unidades_empresa WHERE id = s.unidad_id;

    IF _action = 'direction' THEN
      IF _direction IS NULL OR _direction NOT IN ('AB','BA') THEN RAISE EXCEPTION 'Recorrido inválido'; END IF;
      IF v.id IS NOT NULL AND EXISTS(SELECT 1 FROM qard_viajes_pasajero WHERE viaje_id = v.id AND estado = 'abierto') THEN
        RAISE EXCEPTION 'Hay pasajeros pendientes de bajada; registra su salida antes de cambiar el sentido';
      END IF;
      UPDATE terminal_chofer_sesiones SET direccion = _direction WHERE id = s.id;
      IF v.id IS NOT NULL THEN UPDATE viajes_realizados SET direccion = _direction WHERE id = v.id; END IF;

    ELSIF _action = 'tick' THEN
      IF _lat IS NULL OR _lng IS NULL OR abs(_lat) > 90 OR abs(_lng) > 180 THEN RAISE EXCEPTION 'Ubicación inválida'; END IF;
      UPDATE proveedor_locations SET latitude = _lat, longitude = _lng, updated_at = now() WHERE user_id = uid;
      IF NOT FOUND THEN INSERT INTO proveedor_locations(user_id, latitude, longitude) VALUES (uid, _lat, _lng); END IF;
      endlat := CASE WHEN v.direccion = 'BA' THEN p.route_origin_lat ELSE p.route_destination_lat END;
      endlng := CASE WHEN v.direccion = 'BA' THEN p.route_origin_lng ELSE p.route_destination_lng END;
      IF endlat IS NULL OR endlng IS NULL OR v.id IS NULL OR now() - v.inicio_at < interval '60 seconds' THEN
        RETURN terminal_private.snapshot();
      END IF;
      radius := LEAST(GREATEST(COALESCE(u.geofence_radius_m, 150), 30), 500);
      distance := 2 * 6371000 * asin(sqrt(
        power(sin(radians((endlat - _lat) / 2)), 2) +
        cos(radians(_lat)) * cos(radians(endlat)) * power(sin(radians((endlng - _lng) / 2)), 2)
      ));
      IF distance > radius THEN RETURN terminal_private.snapshot(); END IF;
      IF EXISTS(SELECT 1 FROM qard_viajes_pasajero WHERE viaje_id = v.id AND estado = 'abierto') THEN
        RETURN terminal_private.snapshot();
      END IF;
      UPDATE viajes_realizados SET estado='completado', fin_at=now(), fin_lat=_lat, fin_lng=_lng, fin_manual=false WHERE id = v.id;
      s.direccion := CASE WHEN v.direccion = 'AB' THEN 'BA' ELSE 'AB' END;
      UPDATE terminal_chofer_sesiones SET direccion = s.direccion WHERE id = s.id;
      PERFORM terminal_private.sync_assignment(uid);
      SELECT * INTO s FROM terminal_chofer_sesiones WHERE id = s.id;
      SELECT COALESCE(max(numero_viaje), 0) + 1 INTO n FROM viajes_realizados WHERE chofer_id = s.chofer_id AND fecha = today;
      INSERT INTO viajes_realizados(chofer_id, unidad_id, producto_id, fecha, jornada_date, session_id, numero_viaje, inicio_at, inicio_lat, inicio_lng, inicio_manual, estado, direccion)
      VALUES (s.chofer_id, s.unidad_id, s.producto_id, today, today, s.id, n, now(), _lat, _lng, false, 'en_curso', s.direccion);

    ELSE
      IF stop_reason NOT IN ('break', 'mechanical', 'end_of_shift') THEN
        RAISE EXCEPTION 'Motivo de apagado inválido';
      END IF;
      IF stop_reason = 'end_of_shift' THEN
        IF EXISTS(
          SELECT 1 FROM qard_viajes_pasajero qp
          JOIN viajes_realizados vt ON vt.id = qp.viaje_id
          WHERE vt.session_id = s.id AND qp.estado = 'abierto'
        ) THEN
          RAISE EXCEPTION 'Hay pasajeros pendientes de bajada; registra su salida antes de apagar';
        END IF;
        UPDATE viajes_realizados
        SET estado='completado', fin_at=now(), fin_lat=_lat, fin_lng=_lng, fin_manual=true
        WHERE session_id = s.id AND estado = 'en_curso';
        UPDATE terminal_chofer_pausas SET ended_at = now() WHERE owner_id = uid AND ended_at IS NULL;
      ELSE
        -- Pause without closing the active trip; record the pause row for the daily log.
        UPDATE terminal_chofer_pausas SET ended_at = now() WHERE owner_id = uid AND ended_at IS NULL;
        INSERT INTO terminal_chofer_pausas(owner_id, chofer_id, session_id, viaje_id, jornada_date, reason, started_at)
        VALUES (uid, s.chofer_id, s.id, v.id, today, stop_reason, now());
      END IF;

      UPDATE terminal_chofer_sesiones SET ended_at = now(), end_reason = stop_reason WHERE id = s.id;
      UPDATE profiles
      SET estado='offline', active_route_producto_id=NULL, active_chofer_id=NULL, active_unidad_id=NULL, active_transport_type=NULL
      WHERE user_id = uid;

      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'reason', ps.reason,
        'start', ps.started_at,
        'end', ps.ended_at,
        'minutes', CASE WHEN ps.ended_at IS NOT NULL THEN round(extract(epoch FROM (ps.ended_at - ps.started_at)) / 60) ELSE NULL END
      ) ORDER BY ps.started_at), '[]'::jsonb) INTO pauses_json
      FROM terminal_chofer_pausas ps
      WHERE ps.owner_id = uid AND ps.jornada_date = today;

      SELECT jsonb_build_object(
        'driver', report_driver.nombre,
        'date', today,
        'end_reason', stop_reason,
        'trips', COALESCE(jsonb_agg(jsonb_build_object(
          'route', pr.nombre,
          'plates', un.placas,
          'direction', vt.direccion,
          'start', vt.inicio_at,
          'end', vt.fin_at,
          'minutes', round(extract(epoch FROM (vt.fin_at - vt.inicio_at)) / 60)
        )) FILTER (WHERE vt.id IS NOT NULL), '[]'::jsonb),
        'pauses', pauses_json,
        'total_trips', count(vt.id),
        'total_minutes', COALESCE(round(sum(extract(epoch FROM (vt.fin_at - vt.inicio_at))) / 60), 0)
      ) INTO rep
      FROM choferes_empresa report_driver
      LEFT JOIN viajes_realizados vt ON vt.chofer_id = report_driver.id AND vt.fecha = today AND vt.estado = 'completado'
      LEFT JOIN productos pr ON pr.id = vt.producto_id
      LEFT JOIN unidades_empresa un ON un.id = vt.unidad_id
      WHERE report_driver.id = s.chofer_id
      GROUP BY report_driver.nombre;

      INSERT INTO terminal_chofer_reportes(owner_id, session_id, jornada_date, report)
      VALUES (uid, s.id, today, COALESCE(rep, '{}'::jsonb))
      ON CONFLICT (session_id) DO UPDATE SET report = EXCLUDED.report, updated_at = now();
    END IF;
  ELSE
    RAISE EXCEPTION 'Acción inválida';
  END IF;
  RETURN terminal_private.snapshot();
END $function$;

CREATE OR REPLACE FUNCTION public.terminal_chofer_action(
  _action text,
  _assignment uuid DEFAULT NULL::uuid,
  _direction text DEFAULT 'AB'::text,
  _lat double precision DEFAULT NULL::double precision,
  _lng double precision DEFAULT NULL::double precision,
  _session uuid DEFAULT NULL::uuid,
  _reason text DEFAULT 'end_of_shift'::text
)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  SELECT terminal_private.action(_action, _assignment, _direction, _lat, _lng, _session, _reason)
$function$;

REVOKE ALL ON FUNCTION terminal_private.action(text, uuid, text, double precision, double precision, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION terminal_private.action(text, uuid, text, double precision, double precision, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.terminal_chofer_action(text, uuid, text, double precision, double precision, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.terminal_chofer_action(text, uuid, text, double precision, double precision, uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION terminal_private.start_route(
  _assignment uuid,
  _producto uuid,
  _direction text DEFAULT 'AB'::text,
  _lat double precision DEFAULT NULL::double precision,
  _lng double precision DEFAULT NULL::double precision
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'terminal_private'
AS $function$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'America/Hermosillo')::date;
  a asignaciones_chofer%ROWTYPE;
  c choferes_empresa%ROWTYPE;
  p productos%ROWTYPE;
  u unidades_empresa%ROWTYPE;
  s terminal_chofer_sesiones%ROWTYPE;
  v viajes_realizados%ROWTYPE;
  pause_row terminal_chofer_pausas%ROWTYPE;
  current_id uuid;
  current_count int;
  resume_dir text;
  next_dir text;
  endlat double precision;
  endlng double precision;
  radius double precision;
  distance double precision;
  arrived boolean := false;
  n int;
BEGIN
  IF uid IS NULL OR COALESCE(auth.jwt()->>'is_anonymous','false')='true' OR public.cuenta_esta_bloqueada(uid) THEN
    RAISE EXCEPTION 'unauthorized';
  END IF;
  IF _direction IS NULL OR _direction NOT IN ('AB','BA') THEN
    RAISE EXCEPTION 'Recorrido inválido';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(uid::text, 761));

  SELECT * INTO a FROM asignaciones_chofer WHERE id = _assignment;
  SELECT * INTO c FROM choferes_empresa WHERE id = a.chofer_id AND user_id = uid AND is_active;
  SELECT * INTO u FROM unidades_empresa WHERE id = a.unidad_id AND is_active;
  SELECT * INTO p FROM productos WHERE id = _producto AND is_available AND is_mobile;

  IF c.id IS NULL OR u.id IS NULL OR p.id IS NULL
    OR c.proveedor_id IS DISTINCT FROM u.proveedor_id
    OR c.proveedor_id IS DISTINCT FROM p.proveedor_id
    OR c.transport_type IS DISTINCT FROM u.transport_type
    OR NOT ((c.transport_type='publico' AND p.route_type IN ('urbana','publica'))
      OR (c.transport_type='foraneo' AND p.route_type='foranea')
      OR (c.transport_type='taxi_colectivo' AND p.route_type='taxi_colectivo')) THEN
    RAISE EXCEPTION 'Ruta o unidad no asignada a este chofer';
  END IF;
  IF a.id IS DISTINCT FROM (
    SELECT aa.id FROM asignaciones_chofer aa
    WHERE aa.chofer_id = c.id AND aa.fecha <= today
    ORDER BY aa.fecha DESC, aa.created_at DESC, aa.id LIMIT 1
  ) THEN
    RAISE EXCEPTION 'Asignación anterior no vigente';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(u.id::text, 761));
  SELECT * INTO s FROM terminal_chofer_sesiones WHERE owner_id = uid AND ended_at IS NULL FOR UPDATE;
  IF s.id IS NOT NULL THEN RETURN terminal_private.snapshot(); END IF;
  IF EXISTS(SELECT 1 FROM terminal_chofer_sesiones WHERE unidad_id = u.id AND ended_at IS NULL) THEN
    RAISE EXCEPTION 'La unidad está operando con otro chofer';
  END IF;

  -- Close any open break/mechanical pause as the driver comes back online.
  UPDATE terminal_chofer_pausas
  SET ended_at = now()
  WHERE owner_id = uid AND ended_at IS NULL
  RETURNING * INTO pause_row;

  -- Recover earlier-day abandoned trips owned by this driver (never another driver's or pending exits).
  PERFORM x.id FROM viajes_realizados x
  JOIN choferes_empresa ce ON ce.id = x.chofer_id
  WHERE ce.user_id = uid AND x.estado = 'en_curso' FOR UPDATE OF x;

  IF EXISTS(
    SELECT 1 FROM viajes_realizados x
    JOIN choferes_empresa ce ON ce.id = x.chofer_id
    JOIN qard_viajes_pasajero qp ON qp.viaje_id = x.id
    WHERE ce.user_id = uid AND x.estado = 'en_curso' AND x.fecha < today AND qp.estado = 'abierto'
  ) THEN
    RAISE EXCEPTION 'Hay pasajeros pendientes de bajada en un viaje anterior';
  END IF;

  UPDATE viajes_realizados x
  SET estado = 'cancelado', fin_manual = true
  FROM choferes_empresa ce
  WHERE ce.id = x.chofer_id AND ce.user_id = uid
    AND x.estado = 'en_curso' AND x.fecha < today
    AND (
      x.session_id IS NULL
      OR EXISTS(SELECT 1 FROM terminal_chofer_sesiones ts WHERE ts.id = x.session_id AND ts.ended_at IS NOT NULL)
    );

  -- Check for a paused/open trip from today on this driver or unit.
  SELECT count(*), min(x.id::text)::uuid INTO current_count, current_id
  FROM viajes_realizados x
  JOIN choferes_empresa ce ON ce.id = x.chofer_id
  WHERE (ce.user_id = uid OR x.unidad_id = u.id) AND x.estado = 'en_curso';

  IF current_count > 0 THEN
    SELECT * INTO v FROM viajes_realizados WHERE id = current_id FOR UPDATE;
    IF current_count <> 1 OR v.chofer_id IS DISTINCT FROM c.id THEN
      RAISE EXCEPTION 'La unidad está operando con otro chofer';
    END IF;
    IF v.fecha <> today THEN
      RAISE EXCEPTION 'Hay un viaje abierto de otro día; revisa la terminal';
    END IF;
    IF v.session_id IS NOT NULL AND EXISTS(
      SELECT 1 FROM terminal_chofer_sesiones ts WHERE ts.id = v.session_id AND ts.ended_at IS NULL
    ) THEN
      RAISE EXCEPTION 'La unidad está operando con otro chofer';
    END IF;

    IF v.unidad_id IS DISTINCT FROM u.id OR v.producto_id IS DISTINCT FROM p.id THEN
      -- Route or unit changed while paused: preserve trips with passengers, cancel empty ones.
      IF EXISTS(SELECT 1 FROM qard_viajes_pasajero WHERE viaje_id = v.id AND estado = 'abierto') THEN
        RAISE EXCEPTION 'Hay pasajeros pendientes de bajada; registra su salida antes de cambiar de ruta';
      END IF;
      IF COALESCE(v.pasajeros_subidos, 0) > 0 OR EXISTS(SELECT 1 FROM qard_viajes_pasajero WHERE viaje_id = v.id) THEN
        UPDATE viajes_realizados
        SET estado = 'completado', fin_at = COALESCE(pause_row.started_at, now()), fin_lat = _lat, fin_lng = _lng, fin_manual = true
        WHERE id = v.id;
      ELSE
        UPDATE viajes_realizados SET estado = 'cancelado', fin_manual = true WHERE id = v.id;
      END IF;
    ELSE
      -- Same route and unit: resume the exact same trip unless the vehicle already reached the destination geofence.
      resume_dir := COALESCE(v.direccion, _direction);
      endlat := CASE WHEN resume_dir = 'BA' THEN p.route_origin_lat ELSE p.route_destination_lat END;
      endlng := CASE WHEN resume_dir = 'BA' THEN p.route_origin_lng ELSE p.route_destination_lng END;
      radius := LEAST(GREATEST(COALESCE(u.geofence_radius_m, 150), 30), 500);
      IF _lat IS NOT NULL AND _lng IS NOT NULL AND abs(_lat) <= 90 AND abs(_lng) <= 180
        AND endlat IS NOT NULL AND endlng IS NOT NULL AND v.inicio_at IS NOT NULL
        AND now() - v.inicio_at >= interval '60 seconds' THEN
        distance := 2 * 6371000 * asin(sqrt(
          power(sin(radians((endlat - _lat) / 2)), 2) +
          cos(radians(_lat)) * cos(radians(endlat)) * power(sin(radians((endlng - _lng) / 2)), 2)
        ));
        arrived := distance <= radius AND NOT EXISTS(
          SELECT 1 FROM qard_viajes_pasajero WHERE viaje_id = v.id AND estado = 'abierto'
        );
      END IF;

      IF EXISTS(SELECT 1 FROM asignaciones_chofer WHERE chofer_id = c.id AND fecha = today) THEN
        UPDATE asignaciones_chofer SET producto_id = p.id, unidad_id = u.id WHERE chofer_id = c.id AND fecha = today;
      ELSE
        INSERT INTO asignaciones_chofer(chofer_id, producto_id, unidad_id, fecha, asignado_por)
        VALUES (c.id, p.id, u.id, today, a.asignado_por);
      END IF;

      IF arrived THEN
        UPDATE viajes_realizados SET estado = 'completado', fin_at = now(), fin_lat = _lat, fin_lng = _lng, fin_manual = false WHERE id = v.id;
        next_dir := CASE WHEN resume_dir = 'AB' THEN 'BA' ELSE 'AB' END;
        INSERT INTO terminal_chofer_sesiones(owner_id, chofer_id, unidad_id, producto_id, direccion, jornada_date)
        VALUES (uid, c.id, u.id, p.id, next_dir, today) RETURNING * INTO s;
        SELECT COALESCE(max(numero_viaje), 0) + 1 INTO n FROM viajes_realizados WHERE chofer_id = c.id AND fecha = today;
        INSERT INTO viajes_realizados(chofer_id, unidad_id, producto_id, fecha, jornada_date, session_id, numero_viaje, inicio_at, inicio_lat, inicio_lng, inicio_manual, estado, direccion)
        VALUES (c.id, u.id, p.id, today, today, s.id, n, now(), _lat, _lng, false, 'en_curso', next_dir);
      ELSE
        INSERT INTO terminal_chofer_sesiones(owner_id, chofer_id, unidad_id, producto_id, direccion, jornada_date)
        VALUES (uid, c.id, u.id, p.id, resume_dir, today) RETURNING * INTO s;
        UPDATE viajes_realizados SET session_id = s.id, jornada_date = today WHERE id = v.id;
      END IF;

      UPDATE profiles
      SET estado = 'available', route_name = p.nombre, active_route_producto_id = p.id,
          active_chofer_id = c.id, active_unidad_id = u.id, active_transport_type = c.transport_type
      WHERE user_id = uid;
      IF _lat IS NOT NULL AND _lng IS NOT NULL AND abs(_lat) <= 90 AND abs(_lng) <= 180 THEN
        UPDATE proveedor_locations SET latitude = _lat, longitude = _lng, updated_at = now() WHERE user_id = uid;
        IF NOT FOUND THEN INSERT INTO proveedor_locations(user_id, latitude, longitude) VALUES (uid, _lat, _lng); END IF;
      END IF;
      RETURN terminal_private.snapshot();
    END IF;
  END IF;

  IF EXISTS(SELECT 1 FROM asignaciones_chofer WHERE chofer_id = c.id AND fecha = today) THEN
    UPDATE asignaciones_chofer SET producto_id = p.id, unidad_id = u.id WHERE chofer_id = c.id AND fecha = today RETURNING id INTO current_id;
  ELSE
    INSERT INTO asignaciones_chofer(chofer_id, producto_id, unidad_id, fecha, asignado_por)
    VALUES (c.id, p.id, u.id, today, a.asignado_por) RETURNING id INTO current_id;
  END IF;
  RETURN terminal_private.action('start', current_id, _direction, _lat, _lng, NULL, 'end_of_shift');
END $function$;