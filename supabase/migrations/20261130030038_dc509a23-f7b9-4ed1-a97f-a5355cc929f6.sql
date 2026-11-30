CREATE OR REPLACE FUNCTION terminal_private.snapshot() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,terminal_private AS $$
DECLARE uid uuid:=auth.uid(); today date:=(now() AT TIME ZONE 'America/Hermosillo')::date; options jsonb; trips jsonb; sess jsonb;
BEGIN
 IF uid IS NULL OR COALESCE(auth.jwt()->>'is_anonymous','false')='true' OR public.cuenta_esta_bloqueada(uid) THEN RAISE EXCEPTION 'unauthorized'; END IF;
 SELECT to_jsonb(s) INTO sess FROM terminal_chofer_sesiones s WHERE s.owner_id=uid AND s.ended_at IS NULL;
 SELECT COALESCE(jsonb_agg(x ORDER BY x.route_name,x.chofer_id),'[]'::jsonb) INTO options FROM (
 SELECT a.id AS assignment_id,c.id AS chofer_id,c.nombre AS driver_name,c.transport_type,pr.nombre AS business_name,p.id AS producto_id,p.nombre AS route_name,p.route_type,u.id AS unidad_id,u.nombre AS unit_name,u.descripcion,u.marca,u.modelo,u.placas,(p.id=a.producto_id) AS is_assigned,p.route_origin_lat,p.route_origin_lng,p.route_destination_lat,p.route_destination_lng
 FROM choferes_empresa c
 JOIN LATERAL (SELECT aa.* FROM asignaciones_chofer aa WHERE aa.chofer_id=c.id AND aa.fecha<=today ORDER BY aa.fecha DESC,aa.created_at DESC,aa.id LIMIT 1) a ON true
 JOIN unidades_empresa u ON u.id=CASE WHEN (sess->>'chofer_id')::uuid=c.id THEN (sess->>'unidad_id')::uuid ELSE a.unidad_id END
 JOIN proveedores pr ON pr.id=c.proveedor_id
 JOIN productos p ON p.proveedor_id=c.proveedor_id
 WHERE c.user_id=uid AND c.is_active AND u.is_active AND c.proveedor_id=u.proveedor_id AND u.transport_type=c.transport_type
 AND ((p.is_available AND p.is_mobile) OR p.id=(sess->>'producto_id')::uuid)
 AND ((c.transport_type='publico' AND p.route_type IN ('urbana','publica')) OR (c.transport_type='foraneo' AND p.route_type='foranea') OR (c.transport_type='taxi_colectivo' AND p.route_type='taxi_colectivo'))
 ) x;
 SELECT COALESCE(jsonb_agg(x ORDER BY x.inicio_at DESC),'[]'::jsonb) INTO trips FROM (
 SELECT v.id,v.numero_viaje,v.estado,v.inicio_at,v.fin_at,v.direccion,v.producto_id,v.session_id,v.pasajeros_subidos,v.pasajeros_bajados,v.pasajeros_a_bordo,p.nombre AS route_name,p.route_type,
 (SELECT count(*) FROM qard_viajes_pasajero qp WHERE qp.viaje_id=v.id) AS digital_count
 FROM viajes_realizados v JOIN choferes_empresa c ON c.id=v.chofer_id LEFT JOIN productos p ON p.id=v.producto_id
 WHERE c.user_id=uid AND (v.fecha=today OR (v.estado='en_curso' AND v.session_id=(sess->>'id')::uuid)) AND c.transport_type IN ('publico','foraneo','taxi_colectivo')
 ) x;
 RETURN jsonb_build_object('options',options,'session',sess,'trips',trips,'jornada_date',today);
END $$;

CREATE OR REPLACE FUNCTION public.terminal_chofer_start_route(_assignment uuid,_producto uuid,_direction text DEFAULT 'AB',_lat double precision DEFAULT NULL,_lng double precision DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,terminal_private AS $$
DECLARE uid uuid:=auth.uid(); today date:=(now() AT TIME ZONE 'America/Hermosillo')::date; a asignaciones_chofer%ROWTYPE; c choferes_empresa%ROWTYPE; p productos%ROWTYPE; u unidades_empresa%ROWTYPE; s terminal_chofer_sesiones%ROWTYPE; v viajes_realizados%ROWTYPE; current_id uuid; current_count int; rep jsonb;
BEGIN
 IF uid IS NULL OR COALESCE(auth.jwt()->>'is_anonymous','false')='true' OR public.cuenta_esta_bloqueada(uid) THEN RAISE EXCEPTION 'unauthorized'; END IF;
 IF _direction IS NULL OR _direction NOT IN ('AB','BA') THEN RAISE EXCEPTION 'Recorrido inválido'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,761));
 SELECT * INTO a FROM asignaciones_chofer WHERE id=_assignment;
 SELECT * INTO c FROM choferes_empresa WHERE id=a.chofer_id AND user_id=uid AND is_active;
 SELECT * INTO u FROM unidades_empresa WHERE id=a.unidad_id AND is_active;
 SELECT * INTO p FROM productos WHERE id=_producto AND is_available AND is_mobile;
 IF c.id IS NULL OR u.id IS NULL OR p.id IS NULL OR c.proveedor_id IS DISTINCT FROM u.proveedor_id OR c.proveedor_id IS DISTINCT FROM p.proveedor_id OR c.transport_type IS DISTINCT FROM u.transport_type
 OR NOT ((c.transport_type='publico' AND p.route_type IN ('urbana','publica')) OR (c.transport_type='foraneo' AND p.route_type='foranea') OR (c.transport_type='taxi_colectivo' AND p.route_type='taxi_colectivo')) THEN RAISE EXCEPTION 'Ruta o unidad no asignada a este chofer'; END IF;
 IF a.id IS DISTINCT FROM (SELECT aa.id FROM asignaciones_chofer aa WHERE aa.chofer_id=c.id AND aa.fecha<=today ORDER BY aa.fecha DESC,aa.created_at DESC,aa.id LIMIT 1) THEN RAISE EXCEPTION 'Asignación anterior no vigente'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u.id::text,761));
 SELECT * INTO s FROM terminal_chofer_sesiones WHERE owner_id=uid AND ended_at IS NULL FOR UPDATE;
 IF s.id IS NOT NULL THEN RETURN terminal_private.snapshot(); END IF;
 IF EXISTS(SELECT 1 FROM terminal_chofer_sesiones WHERE unidad_id=u.id AND ended_at IS NULL) THEN RAISE EXCEPTION 'La unidad está operando con otro chofer'; END IF;
 -- Only this driver's previous-day operational records, never another driver's or money records.
 PERFORM x.id FROM viajes_realizados x JOIN choferes_empresa ce ON ce.id=x.chofer_id WHERE ce.user_id=uid AND x.estado='en_curso' FOR UPDATE OF x;
 IF EXISTS(SELECT 1 FROM viajes_realizados x JOIN choferes_empresa ce ON ce.id=x.chofer_id JOIN qard_viajes_pasajero qp ON qp.viaje_id=x.id WHERE ce.user_id=uid AND x.estado='en_curso' AND x.fecha<today AND qp.estado='abierto') THEN RAISE EXCEPTION 'Hay pasajeros pendientes de bajada en un viaje anterior'; END IF;
 UPDATE viajes_realizados x SET estado='cancelado',fin_manual=true FROM choferes_empresa ce WHERE ce.id=x.chofer_id AND ce.user_id=uid AND x.estado='en_curso' AND x.fecha<today AND x.session_id IS NULL;
 -- Resume today's existing trip instead of manufacturing a new trip or charging again.
 SELECT count(*),min(x.id::text)::uuid INTO current_count,current_id FROM viajes_realizados x JOIN choferes_empresa ce ON ce.id=x.chofer_id WHERE (ce.user_id=uid OR x.unidad_id=u.id) AND x.estado='en_curso';
 IF current_count>0 THEN
  SELECT * INTO v FROM viajes_realizados WHERE id=current_id FOR UPDATE;
  IF current_count<>1 OR v.chofer_id IS DISTINCT FROM c.id OR v.unidad_id IS DISTINCT FROM u.id OR v.producto_id IS DISTINCT FROM p.id OR v.session_id IS NOT NULL OR v.fecha<>today THEN RAISE EXCEPTION 'Hay un viaje abierto en otra ruta o unidad; continúa su ruta antes de cambiar'; END IF;
  INSERT INTO terminal_chofer_sesiones(owner_id,chofer_id,unidad_id,producto_id,direccion,jornada_date) VALUES(uid,c.id,u.id,p.id,COALESCE(v.direccion,_direction),today) RETURNING * INTO s;
  UPDATE viajes_realizados SET session_id=s.id,jornada_date=today WHERE id=v.id;
  UPDATE profiles SET estado='available',route_name=p.nombre,active_route_producto_id=p.id,active_chofer_id=c.id,active_unidad_id=u.id,active_transport_type=c.transport_type WHERE user_id=uid;
  RETURN terminal_private.snapshot();
 END IF;
 IF EXISTS(SELECT 1 FROM asignaciones_chofer WHERE chofer_id=c.id AND fecha=today) THEN
  UPDATE asignaciones_chofer SET producto_id=p.id WHERE chofer_id=c.id AND fecha=today RETURNING id INTO current_id;
 ELSE INSERT INTO asignaciones_chofer(chofer_id,producto_id,unidad_id,fecha,asignado_por) VALUES(c.id,p.id,u.id,today,a.asignado_por) RETURNING id INTO current_id; END IF;
 RETURN terminal_private.action('start',current_id,_direction,_lat,_lng,NULL);
END $$;
REVOKE ALL ON FUNCTION public.terminal_chofer_start_route(uuid,uuid,text,double precision,double precision) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.terminal_chofer_start_route(uuid,uuid,text,double precision,double precision) TO authenticated;
