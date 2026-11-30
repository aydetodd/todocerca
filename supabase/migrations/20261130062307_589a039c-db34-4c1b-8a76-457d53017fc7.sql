CREATE OR REPLACE FUNCTION terminal_private.snapshot() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,terminal_private AS $$
DECLARE uid uuid:=auth.uid(); today date:=(now() AT TIME ZONE 'America/Hermosillo')::date; options jsonb; trips jsonb; sess jsonb;
BEGIN
 IF uid IS NULL OR COALESCE(auth.jwt()->>'is_anonymous','false')='true' OR public.cuenta_esta_bloqueada(uid) THEN RAISE EXCEPTION 'unauthorized'; END IF;
 SELECT to_jsonb(s) INTO sess FROM terminal_chofer_sesiones s WHERE s.owner_id=uid AND s.ended_at IS NULL;
 SELECT COALESCE(jsonb_agg(x ORDER BY x.route_name,x.chofer_id),'[]'::jsonb) INTO options FROM (
  SELECT a.id AS assignment_id,c.id AS chofer_id,c.nombre AS driver_name,c.transport_type,pr.nombre AS business_name,p.id AS producto_id,p.nombre AS route_name,p.route_type,u.id AS unidad_id,u.nombre AS unit_name,u.numero_economico,u.descripcion,u.marca,u.modelo,u.placas,(p.id=a.producto_id) AS is_assigned,p.route_origin_lat,p.route_origin_lng,p.route_destination_lat,p.route_destination_lng
  FROM choferes_empresa c
  JOIN LATERAL (SELECT aa.* FROM asignaciones_chofer aa WHERE aa.chofer_id=c.id AND aa.fecha<=today ORDER BY aa.fecha DESC,aa.created_at DESC,aa.id LIMIT 1) a ON true
  JOIN unidades_empresa u ON u.id=CASE WHEN (sess->>'chofer_id')::uuid=c.id THEN (sess->>'unidad_id')::uuid ELSE a.unidad_id END
  JOIN proveedores pr ON pr.id=c.proveedor_id
  JOIN productos p ON p.proveedor_id=c.proveedor_id
  WHERE c.user_id=uid AND c.is_active AND u.is_active AND c.proveedor_id=u.proveedor_id AND u.transport_type=c.transport_type
   AND ((p.is_available AND p.is_mobile) OR p.id=(sess->>'producto_id')::uuid)
   AND ((c.transport_type='publico' AND p.route_type IN ('urbana','publica')) OR (c.transport_type='foraneo' AND p.route_type='foranea') OR (c.transport_type='taxi_colectivo' AND p.route_type='taxi_colectivo'))
 ) x;
 SELECT COALESCE(jsonb_agg(x ORDER BY x.numero_viaje DESC,x.inicio_at DESC),'[]'::jsonb) INTO trips FROM (
  SELECT v.id,v.numero_viaje,v.estado,v.inicio_at,v.fin_at,v.direccion,v.producto_id,v.session_id,v.pasajeros_subidos,v.pasajeros_bajados,v.pasajeros_a_bordo,p.nombre AS route_name,p.route_type,
   (SELECT count(*) FROM qard_viajes_pasajero qp WHERE qp.viaje_id=v.id) AS digital_count
  FROM viajes_realizados v JOIN choferes_empresa c ON c.id=v.chofer_id LEFT JOIN productos p ON p.id=v.producto_id
  WHERE c.user_id=uid AND v.estado IN ('en_curso','completado') AND (v.fecha=today OR (v.estado='en_curso' AND v.session_id=(sess->>'id')::uuid)) AND c.transport_type IN ('publico','foraneo','taxi_colectivo')
 ) x;
 RETURN jsonb_build_object('options',options,'session',sess,'trips',trips,'jornada_date',today);
END $$;

CREATE OR REPLACE FUNCTION terminal_private.action(_action text,_assignment uuid DEFAULT NULL,_direction text DEFAULT 'AB',_lat double precision DEFAULT NULL,_lng double precision DEFAULT NULL,_session uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,terminal_private AS $$
DECLARE uid uuid:=auth.uid(); today date:=(now() AT TIME ZONE 'America/Hermosillo')::date; s terminal_chofer_sesiones%ROWTYPE; a asignaciones_chofer%ROWTYPE; c choferes_empresa%ROWTYPE; p productos%ROWTYPE; u unidades_empresa%ROWTYPE; v viajes_realizados%ROWTYPE; n int; endlat double precision; endlng double precision; distance double precision; radius double precision; rep jsonb;
BEGIN
 IF uid IS NULL OR COALESCE(auth.jwt()->>'is_anonymous','false')='true' OR public.cuenta_esta_bloqueada(uid) THEN RAISE EXCEPTION 'unauthorized'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,761));
 SELECT * INTO s FROM terminal_chofer_sesiones WHERE owner_id=uid AND ended_at IS NULL FOR UPDATE;
 IF _action='start' THEN
  IF s.id IS NOT NULL THEN RETURN terminal_private.snapshot(); END IF;
  IF _direction NOT IN ('AB','BA') THEN RAISE EXCEPTION 'Recorrido inválido'; END IF;
  SELECT * INTO a FROM asignaciones_chofer WHERE id=_assignment;
  SELECT * INTO c FROM choferes_empresa WHERE id=a.chofer_id AND user_id=uid AND is_active;
  SELECT * INTO p FROM productos WHERE id=a.producto_id;
  SELECT * INTO u FROM unidades_empresa WHERE id=a.unidad_id AND is_active;
  IF c.id IS NULL OR p.id IS NULL OR u.id IS NULL OR a.fecha>today OR c.proveedor_id<>u.proveedor_id OR c.transport_type<>u.transport_type OR NOT ((c.transport_type='publico' AND p.route_type IN ('urbana','publica')) OR (c.transport_type='foraneo' AND p.route_type='foranea') OR (c.transport_type='taxi_colectivo' AND p.route_type='taxi_colectivo')) THEN RAISE EXCEPTION 'Ruta o unidad no asignada a este chofer'; END IF;
  IF a.fecha IS DISTINCT FROM (SELECT max(current_assignment.fecha) FROM asignaciones_chofer current_assignment WHERE current_assignment.chofer_id=c.id AND current_assignment.fecha<=today) THEN RAISE EXCEPTION 'Asignación anterior no vigente'; END IF;
  IF EXISTS(SELECT 1 FROM viajes_realizados x JOIN choferes_empresa ce ON ce.id=x.chofer_id WHERE (ce.user_id=uid OR x.unidad_id=u.id) AND x.estado='en_curso') THEN RAISE EXCEPTION 'Ya hay un viaje abierto; ciérralo antes de iniciar la terminal'; END IF;
  INSERT INTO terminal_chofer_sesiones(owner_id,chofer_id,unidad_id,producto_id,direccion,jornada_date) VALUES(uid,c.id,u.id,p.id,_direction,today) RETURNING * INTO s;
  IF EXISTS(SELECT 1 FROM asignaciones_chofer WHERE chofer_id=c.id AND fecha=today) THEN
   UPDATE asignaciones_chofer SET producto_id=p.id,unidad_id=u.id WHERE chofer_id=c.id AND fecha=today;
  ELSE INSERT INTO asignaciones_chofer(chofer_id,producto_id,unidad_id,fecha,asignado_por) VALUES(c.id,p.id,u.id,today,a.asignado_por); END IF;
  UPDATE profiles SET estado='available',route_name=p.nombre,active_route_producto_id=p.id,active_chofer_id=c.id,active_unidad_id=u.id,active_transport_type=c.transport_type WHERE user_id=uid;
  SELECT COALESCE(max(numero_viaje),0)+1 INTO n FROM viajes_realizados WHERE chofer_id=c.id AND fecha=today;
  INSERT INTO viajes_realizados(chofer_id,unidad_id,producto_id,fecha,jornada_date,session_id,numero_viaje,inicio_at,inicio_lat,inicio_lng,inicio_manual,estado,direccion) VALUES(c.id,u.id,p.id,today,today,s.id,n,now(),_lat,_lng,true,'en_curso',_direction);
 ELSIF _action IN ('stop','tick','direction') THEN
  IF s.id IS NULL THEN RETURN terminal_private.snapshot(); END IF;
  IF _session IS DISTINCT FROM s.id THEN RAISE EXCEPTION 'La sesión cambió; revisa la terminal'; END IF;
  SELECT * INTO v FROM viajes_realizados WHERE session_id=s.id AND estado='en_curso' ORDER BY inicio_at DESC LIMIT 1 FOR UPDATE;
  SELECT * INTO p FROM productos WHERE id=s.producto_id;
  SELECT * INTO u FROM unidades_empresa WHERE id=s.unidad_id;
  IF _action='direction' THEN
   IF _direction IS NULL OR _direction NOT IN ('AB','BA') THEN RAISE EXCEPTION 'Recorrido inválido'; END IF;
   IF v.id IS NOT NULL AND EXISTS(SELECT 1 FROM qard_viajes_pasajero WHERE viaje_id=v.id AND estado='abierto') THEN RAISE EXCEPTION 'Hay pasajeros pendientes de bajada; registra su salida antes de cambiar el sentido'; END IF;
   UPDATE terminal_chofer_sesiones SET direccion=_direction WHERE id=s.id;
   IF v.id IS NOT NULL THEN UPDATE viajes_realizados SET direccion=_direction WHERE id=v.id; END IF;
  ELSIF _action='tick' THEN
   IF _lat IS NULL OR _lng IS NULL OR abs(_lat)>90 OR abs(_lng)>180 THEN RAISE EXCEPTION 'Ubicación inválida'; END IF;
   UPDATE proveedor_locations SET latitude=_lat,longitude=_lng,updated_at=now() WHERE user_id=uid;
   IF NOT FOUND THEN INSERT INTO proveedor_locations(user_id,latitude,longitude) VALUES(uid,_lat,_lng); END IF;
   endlat:=CASE WHEN v.direccion='BA' THEN p.route_origin_lat ELSE p.route_destination_lat END;
   endlng:=CASE WHEN v.direccion='BA' THEN p.route_origin_lng ELSE p.route_destination_lng END;
   IF endlat IS NULL OR endlng IS NULL OR v.id IS NULL OR now()-v.inicio_at<interval '60 seconds' THEN RETURN terminal_private.snapshot(); END IF;
   radius:=LEAST(GREATEST(COALESCE(u.geofence_radius_m,150),30),500);
   distance:=2*6371000*asin(sqrt(power(sin(radians((endlat-_lat)/2)),2)+cos(radians(_lat))*cos(radians(endlat))*power(sin(radians((endlng-_lng)/2)),2)));
   IF distance>radius THEN RETURN terminal_private.snapshot(); END IF;
   IF EXISTS(SELECT 1 FROM qard_viajes_pasajero WHERE viaje_id=v.id AND estado='abierto') THEN RETURN terminal_private.snapshot(); END IF;
   UPDATE viajes_realizados SET estado='completado',fin_at=now(),fin_lat=_lat,fin_lng=_lng,fin_manual=false WHERE id=v.id;
   s.direccion:=CASE WHEN v.direccion='AB' THEN 'BA' ELSE 'AB' END;
   UPDATE terminal_chofer_sesiones SET direccion=s.direccion WHERE id=s.id;
   SELECT COALESCE(max(numero_viaje),0)+1 INTO n FROM viajes_realizados WHERE chofer_id=s.chofer_id AND fecha=today;
   INSERT INTO viajes_realizados(chofer_id,unidad_id,producto_id,fecha,jornada_date,session_id,numero_viaje,inicio_at,inicio_lat,inicio_lng,inicio_manual,estado,direccion) VALUES(s.chofer_id,s.unidad_id,s.producto_id,today,today,s.id,n,now(),_lat,_lng,false,'en_curso',s.direccion);
  ELSE
   IF EXISTS(SELECT 1 FROM qard_viajes_pasajero qp JOIN viajes_realizados vt ON vt.id=qp.viaje_id WHERE vt.session_id=s.id AND qp.estado='abierto') THEN RAISE EXCEPTION 'Hay pasajeros pendientes de bajada; registra su salida antes de apagar'; END IF;
   UPDATE viajes_realizados SET estado='completado',fin_at=now(),fin_lat=_lat,fin_lng=_lng,fin_manual=true WHERE session_id=s.id AND estado='en_curso';
   UPDATE terminal_chofer_sesiones SET ended_at=now() WHERE id=s.id;
   UPDATE profiles SET estado='offline',active_route_producto_id=NULL,active_chofer_id=NULL,active_unidad_id=NULL,active_transport_type=NULL WHERE user_id=uid;
   SELECT jsonb_build_object('driver',c.nombre,'date',today,'trips',COALESCE(jsonb_agg(jsonb_build_object('route',pr.nombre,'plates',un.placas,'direction',vt.direccion,'start',vt.inicio_at,'end',vt.fin_at,'minutes',round(extract(epoch FROM (vt.fin_at-vt.inicio_at))/60))), '[]'::jsonb),'total_trips',count(*),'total_minutes',COALESCE(round(sum(extract(epoch FROM (vt.fin_at-vt.inicio_at)))/60),0)) INTO rep
   FROM viajes_realizados vt JOIN choferes_empresa ce ON ce.id=vt.chofer_id LEFT JOIN productos pr ON pr.id=vt.producto_id LEFT JOIN unidades_empresa un ON un.id=vt.unidad_id JOIN choferes_empresa c ON c.id=s.chofer_id
   WHERE ce.user_id=uid AND vt.fecha=today AND vt.estado='completado' AND ce.transport_type IN ('publico','foraneo','taxi_colectivo') GROUP BY c.nombre;
   INSERT INTO terminal_chofer_reportes(owner_id,session_id,jornada_date,report) VALUES(uid,s.id,today,COALESCE(rep,'{}'::jsonb)) ON CONFLICT(session_id) DO NOTHING;
  END IF;
 ELSE RAISE EXCEPTION 'Acción inválida'; END IF;
 RETURN terminal_private.snapshot();
END $$;

CREATE OR REPLACE FUNCTION terminal_private.switch_route(_session uuid,_producto uuid,_direction text DEFAULT NULL,_lat double precision DEFAULT NULL,_lng double precision DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,terminal_private AS $$
DECLARE uid uuid:=auth.uid(); today date:=(now() AT TIME ZONE 'America/Hermosillo')::date; s terminal_chofer_sesiones%ROWTYPE; c choferes_empresa%ROWTYPE; u unidades_empresa%ROWTYPE; p productos%ROWTYPE; v viajes_realizados%ROWTYPE; dir text; n int;
BEGIN
 IF uid IS NULL OR COALESCE(auth.jwt()->>'is_anonymous','false')='true' OR public.cuenta_esta_bloqueada(uid) THEN RAISE EXCEPTION 'unauthorized'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,761));
 SELECT * INTO s FROM terminal_chofer_sesiones WHERE owner_id=uid AND ended_at IS NULL FOR UPDATE;
 IF s.id IS NULL THEN RETURN terminal_private.snapshot(); END IF;
 IF _session IS DISTINCT FROM s.id THEN RAISE EXCEPTION 'La sesión cambió; revisa la terminal'; END IF;
 dir:=COALESCE(_direction,s.direccion);
 IF dir NOT IN ('AB','BA') THEN RAISE EXCEPTION 'Recorrido inválido'; END IF;
 SELECT * INTO c FROM choferes_empresa WHERE id=s.chofer_id AND user_id=uid AND is_active;
 SELECT * INTO u FROM unidades_empresa WHERE id=s.unidad_id AND is_active;
 SELECT * INTO p FROM productos WHERE id=_producto AND is_available AND is_mobile;
 IF c.id IS NULL OR u.id IS NULL OR p.id IS NULL OR c.proveedor_id IS DISTINCT FROM p.proveedor_id
  OR NOT ((c.transport_type='publico' AND p.route_type IN ('urbana','publica')) OR (c.transport_type='foraneo' AND p.route_type='foranea') OR (c.transport_type='taxi_colectivo' AND p.route_type='taxi_colectivo')) THEN
  RAISE EXCEPTION 'Ruta no asignada a esta familia de transporte';
 END IF;
 IF s.producto_id=p.id AND s.direccion=dir THEN RETURN terminal_private.snapshot(); END IF;
 IF EXISTS(SELECT 1 FROM qard_viajes_pasajero qp JOIN viajes_realizados vt ON vt.id=qp.viaje_id WHERE vt.session_id=s.id AND qp.estado='abierto') THEN
  RAISE EXCEPTION 'Hay pasajeros pendientes de bajada; registra su salida antes de cambiar de ruta';
 END IF;
 SELECT * INTO v FROM viajes_realizados WHERE session_id=s.id AND estado='en_curso' ORDER BY inicio_at DESC LIMIT 1 FOR UPDATE;
 IF v.id IS NOT NULL AND EXISTS(SELECT 1 FROM qard_viajes_pasajero WHERE viaje_id=v.id) THEN
  UPDATE viajes_realizados SET estado='completado',fin_at=now(),fin_lat=_lat,fin_lng=_lng,fin_manual=true WHERE id=v.id;
  SELECT COALESCE(max(numero_viaje),0)+1 INTO n FROM viajes_realizados WHERE chofer_id=s.chofer_id AND fecha=today;
  INSERT INTO viajes_realizados(chofer_id,unidad_id,producto_id,fecha,jornada_date,session_id,numero_viaje,inicio_at,inicio_lat,inicio_lng,inicio_manual,estado,direccion) VALUES(s.chofer_id,s.unidad_id,p.id,today,today,s.id,n,now(),_lat,_lng,true,'en_curso',dir);
 ELSIF v.id IS NOT NULL THEN
  UPDATE viajes_realizados SET producto_id=p.id,direccion=dir,inicio_at=now(),inicio_lat=_lat,inicio_lng=_lng WHERE id=v.id;
 ELSE
  SELECT COALESCE(max(numero_viaje),0)+1 INTO n FROM viajes_realizados WHERE chofer_id=s.chofer_id AND fecha=today;
  INSERT INTO viajes_realizados(chofer_id,unidad_id,producto_id,fecha,jornada_date,session_id,numero_viaje,inicio_at,inicio_lat,inicio_lng,inicio_manual,estado,direccion) VALUES(s.chofer_id,s.unidad_id,p.id,today,today,s.id,n,now(),_lat,_lng,true,'en_curso',dir);
 END IF;
 UPDATE terminal_chofer_sesiones SET producto_id=p.id,direccion=dir WHERE id=s.id;
 UPDATE asignaciones_chofer SET producto_id=p.id WHERE chofer_id=c.id AND fecha=today;
 UPDATE profiles SET route_name=p.nombre,active_route_producto_id=p.id WHERE user_id=uid;
 RETURN terminal_private.snapshot();
END $$;

CREATE OR REPLACE FUNCTION public.terminal_chofer_switch_route(_session uuid,_producto uuid,_direction text DEFAULT NULL,_lat double precision DEFAULT NULL,_lng double precision DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT terminal_private.switch_route(_session,_producto,_direction,_lat,_lng) $$;
REVOKE ALL ON FUNCTION terminal_private.switch_route(uuid,uuid,text,double precision,double precision),public.terminal_chofer_switch_route(uuid,uuid,text,double precision,double precision) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION terminal_private.switch_route(uuid,uuid,text,double precision,double precision),public.terminal_chofer_switch_route(uuid,uuid,text,double precision,double precision) TO authenticated;