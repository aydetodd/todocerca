CREATE OR REPLACE FUNCTION terminal_private.action(_action text, _assignment uuid DEFAULT NULL::uuid, _direction text DEFAULT 'AB'::text, _lat double precision DEFAULT NULL::double precision, _lng double precision DEFAULT NULL::double precision, _session uuid DEFAULT NULL::uuid, _reason text DEFAULT NULL::text)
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
  stop_reason text := COALESCE(NULLIF(_reason, ''), 'break');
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
        -- A trip that never reached the destination geofence is not a completed trip.
        -- Empty trips are cancelled; trips with recorded passengers keep their operations and close manually.
        UPDATE viajes_realizados vt
        SET estado='cancelado', fin_manual=true
        WHERE vt.session_id = s.id AND vt.estado = 'en_curso'
          AND COALESCE(vt.pasajeros_subidos,0) = 0
          AND NOT EXISTS(SELECT 1 FROM qard_viajes_pasajero qp WHERE qp.viaje_id = vt.id);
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

CREATE OR REPLACE FUNCTION public.terminal_chofer_action(_action text, _assignment uuid DEFAULT NULL::uuid, _direction text DEFAULT 'AB'::text, _lat double precision DEFAULT NULL::double precision, _lng double precision DEFAULT NULL::double precision, _session uuid DEFAULT NULL::uuid, _reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  SELECT terminal_private.action(_action, _assignment, _direction, _lat, _lng, _session, _reason)
$function$;