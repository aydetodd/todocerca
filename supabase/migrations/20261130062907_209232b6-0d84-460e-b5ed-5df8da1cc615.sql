CREATE OR REPLACE FUNCTION terminal_private.switch_route(_session uuid,_producto uuid,_direction text DEFAULT NULL,_lat double precision DEFAULT NULL,_lng double precision DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,terminal_private AS $$
DECLARE uid uuid:=auth.uid(); today date:=(now() AT TIME ZONE 'America/Hermosillo')::date; s terminal_chofer_sesiones%ROWTYPE; c choferes_empresa%ROWTYPE; u unidades_empresa%ROWTYPE; p productos%ROWTYPE; v viajes_realizados%ROWTYPE; dir text; n int;
BEGIN
 IF uid IS NULL OR COALESCE(auth.jwt()->>'is_anonymous','false')='true' OR public.cuenta_esta_bloqueada(uid) THEN RAISE EXCEPTION 'unauthorized'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,761));
 SELECT * INTO s FROM terminal_chofer_sesiones WHERE owner_id=uid AND ended_at IS NULL FOR UPDATE;
 IF s.id IS NULL OR _session IS DISTINCT FROM s.id THEN RAISE EXCEPTION 'La sesión no está activa o no pertenece a este chofer'; END IF;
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