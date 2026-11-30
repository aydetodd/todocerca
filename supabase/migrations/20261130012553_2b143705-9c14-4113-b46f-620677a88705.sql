CREATE SCHEMA IF NOT EXISTS terminal_private;
REVOKE ALL ON SCHEMA terminal_private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA terminal_private TO authenticated, service_role;
CREATE TABLE public.terminal_chofer_sesiones (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, chofer_id uuid NOT NULL REFERENCES public.choferes_empresa(id), unidad_id uuid NOT NULL REFERENCES public.unidades_empresa(id), producto_id uuid NOT NULL REFERENCES public.productos(id), jornada_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'America/Hermosillo')::date), direccion text NOT NULL, started_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.terminal_chofer_sesiones TO authenticated;
GRANT ALL ON public.terminal_chofer_sesiones TO service_role;
ALTER TABLE public.terminal_chofer_sesiones ENABLE ROW LEVEL SECURITY;
CREATE POLICY terminal_session_owner_read ON public.terminal_chofer_sesiones FOR SELECT TO authenticated USING (owner_id=auth.uid());
CREATE UNIQUE INDEX terminal_one_active_owner ON public.terminal_chofer_sesiones(owner_id) WHERE ended_at IS NULL;
CREATE UNIQUE INDEX terminal_one_active_unit ON public.terminal_chofer_sesiones(unidad_id) WHERE ended_at IS NULL;
CREATE TABLE public.terminal_chofer_reportes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, session_id uuid NOT NULL UNIQUE REFERENCES public.terminal_chofer_sesiones(id), jornada_date date NOT NULL, report jsonb NOT NULL, whatsapp_status text NOT NULL DEFAULT 'pending_template', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.terminal_chofer_reportes TO authenticated;
GRANT ALL ON public.terminal_chofer_reportes TO service_role;
ALTER TABLE public.terminal_chofer_reportes ENABLE ROW LEVEL SECURITY;
CREATE POLICY terminal_report_owner_read ON public.terminal_chofer_reportes FOR SELECT TO authenticated USING (owner_id=auth.uid());
ALTER TABLE public.viajes_realizados ADD COLUMN IF NOT EXISTS session_id uuid REFERENCES public.terminal_chofer_sesiones(id), ADD COLUMN IF NOT EXISTS jornada_date date;
CREATE INDEX terminal_trip_session ON public.viajes_realizados(session_id);
CREATE OR REPLACE FUNCTION terminal_private.touch_updated() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END $$;
CREATE TRIGGER terminal_session_touch BEFORE UPDATE ON public.terminal_chofer_sesiones FOR EACH ROW EXECUTE FUNCTION terminal_private.touch_updated();
CREATE TRIGGER terminal_report_touch BEFORE UPDATE ON public.terminal_chofer_reportes FOR EACH ROW EXECUTE FUNCTION terminal_private.touch_updated();
CREATE OR REPLACE FUNCTION terminal_private.snapshot() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,terminal_private AS $$
DECLARE uid uuid:=auth.uid(); today date:=(now() AT TIME ZONE 'America/Hermosillo')::date; options jsonb; trips jsonb; sess jsonb;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'unauthorized'; END IF;
 SELECT COALESCE(jsonb_agg(x),'[]'::jsonb) INTO options FROM (
 SELECT DISTINCT ON (a.chofer_id,a.producto_id,a.unidad_id) a.id AS assignment_id,c.id AS chofer_id,c.nombre AS driver_name,c.transport_type,p.id AS producto_id,p.nombre AS route_name,p.route_type,u.id AS unidad_id,u.marca,u.modelo,u.placas,p.route_origin_lat,p.route_origin_lng,p.route_destination_lat,p.route_destination_lng
 FROM asignaciones_chofer a JOIN choferes_empresa c ON c.id=a.chofer_id JOIN productos p ON p.id=a.producto_id JOIN unidades_empresa u ON u.id=a.unidad_id
 WHERE c.user_id=uid AND c.is_active AND u.is_active AND a.fecha<=today AND c.proveedor_id=u.proveedor_id
 AND u.transport_type=c.transport_type AND ((c.transport_type='publico' AND p.route_type IN ('urbana','publica')) OR (c.transport_type='foraneo' AND p.route_type='foranea') OR (c.transport_type='taxi_colectivo' AND p.route_type='taxi_colectivo'))
 ORDER BY a.chofer_id,a.producto_id,a.unidad_id,a.fecha DESC,a.created_at DESC
 ) x;
 SELECT to_jsonb(s) INTO sess FROM terminal_chofer_sesiones s WHERE s.owner_id=uid AND s.ended_at IS NULL;
 SELECT COALESCE(jsonb_agg(x ORDER BY x.inicio_at DESC),'[]'::jsonb) INTO trips FROM (
 SELECT v.id,v.numero_viaje,v.estado,v.inicio_at,v.fin_at,v.direccion,v.producto_id,v.session_id,v.pasajeros_subidos,v.pasajeros_bajados,v.pasajeros_a_bordo,p.nombre AS route_name,p.route_type,
 (SELECT count(*) FROM qard_viajes_pasajero qp WHERE qp.viaje_id=v.id) AS digital_count
 FROM viajes_realizados v JOIN choferes_empresa c ON c.id=v.chofer_id LEFT JOIN productos p ON p.id=v.producto_id
 WHERE c.user_id=uid AND v.fecha=today AND c.transport_type IN ('publico','foraneo','taxi_colectivo')
 ) x;
 RETURN jsonb_build_object('options',options,'session',sess,'trips',trips,'jornada_date',today);
END $$;
CREATE OR REPLACE FUNCTION terminal_private.action(_action text,_assignment uuid DEFAULT NULL,_direction text DEFAULT 'AB',_lat double precision DEFAULT NULL,_lng double precision DEFAULT NULL,_session uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,terminal_private AS $$
DECLARE uid uuid:=auth.uid(); today date:=(now() AT TIME ZONE 'America/Hermosillo')::date; s terminal_chofer_sesiones%ROWTYPE; a asignaciones_chofer%ROWTYPE; c choferes_empresa%ROWTYPE; p productos%ROWTYPE; u unidades_empresa%ROWTYPE; v viajes_realizados%ROWTYPE; n int; endlat double precision; endlng double precision; distance double precision; rep jsonb;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'unauthorized'; END IF;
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
  IF EXISTS(SELECT 1 FROM viajes_realizados x JOIN choferes_empresa ce ON ce.id=x.chofer_id WHERE (ce.user_id=uid OR x.unidad_id=u.id) AND x.estado='en_curso') THEN RAISE EXCEPTION 'Ya hay un viaje abierto; ciérralo antes de iniciar la terminal'; END IF;
  INSERT INTO terminal_chofer_sesiones(owner_id,chofer_id,unidad_id,producto_id,direccion,jornada_date) VALUES(uid,c.id,u.id,p.id,_direction,today) RETURNING * INTO s;
  IF EXISTS(SELECT 1 FROM asignaciones_chofer WHERE chofer_id=c.id AND fecha=today) THEN
   UPDATE asignaciones_chofer SET producto_id=p.id,unidad_id=u.id WHERE chofer_id=c.id AND fecha=today;
  ELSE INSERT INTO asignaciones_chofer(chofer_id,producto_id,unidad_id,fecha,asignado_por) VALUES(c.id,p.id,u.id,today,a.asignado_por); END IF;
  UPDATE profiles SET estado='available',route_name=p.nombre,active_route_producto_id=p.id,active_chofer_id=c.id,active_unidad_id=u.id,active_transport_type=c.transport_type WHERE user_id=uid;
  SELECT COALESCE(max(numero_viaje),0)+1 INTO n FROM viajes_realizados WHERE chofer_id=c.id AND fecha=today;
  INSERT INTO viajes_realizados(chofer_id,unidad_id,producto_id,fecha,jornada_date,session_id,numero_viaje,inicio_at,inicio_lat,inicio_lng,inicio_manual,estado,direccion) VALUES(c.id,u.id,p.id,today,today,s.id,n,now(),_lat,_lng,true,'en_curso',_direction);
 ELSIF _action IN ('stop','tick') THEN
  IF s.id IS NULL THEN RETURN terminal_private.snapshot(); END IF;
  IF _session IS DISTINCT FROM s.id THEN RAISE EXCEPTION 'La sesión cambió; revisa la terminal'; END IF;
  SELECT * INTO v FROM viajes_realizados WHERE session_id=s.id AND estado='en_curso' ORDER BY inicio_at DESC LIMIT 1 FOR UPDATE;
  SELECT * INTO p FROM productos WHERE id=s.producto_id;
  IF _action='tick' THEN
   IF _lat IS NULL OR _lng IS NULL OR abs(_lat)>90 OR abs(_lng)>180 THEN RAISE EXCEPTION 'Ubicación inválida'; END IF;
   UPDATE proveedor_locations SET latitude=_lat,longitude=_lng,updated_at=now() WHERE user_id=uid;
   IF NOT FOUND THEN INSERT INTO proveedor_locations(user_id,latitude,longitude) VALUES(uid,_lat,_lng); END IF;
   endlat:=CASE WHEN v.direccion='BA' THEN p.route_origin_lat ELSE p.route_destination_lat END;
   endlng:=CASE WHEN v.direccion='BA' THEN p.route_origin_lng ELSE p.route_destination_lng END;
   IF endlat IS NULL OR endlng IS NULL OR v.id IS NULL OR now()-v.inicio_at<interval '60 seconds' THEN RETURN terminal_private.snapshot(); END IF;
   distance:=2*6371000*asin(sqrt(power(sin(radians((endlat-_lat)/2)),2)+cos(radians(_lat))*cos(radians(endlat))*power(sin(radians((endlng-_lng)/2)),2)));
   IF distance>50 THEN RETURN terminal_private.snapshot(); END IF;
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
   SELECT jsonb_build_object('driver',c.nombre,'date',s.jornada_date,'trips',COALESCE(jsonb_agg(jsonb_build_object('route',pr.nombre,'plates',un.placas,'direction',vt.direccion,'start',vt.inicio_at,'end',vt.fin_at,'minutes',round(extract(epoch FROM (vt.fin_at-vt.inicio_at))/60))), '[]'::jsonb),'total_trips',count(*),'total_minutes',COALESCE(round(sum(extract(epoch FROM (vt.fin_at-vt.inicio_at)))/60),0)) INTO rep
   FROM viajes_realizados vt JOIN choferes_empresa ce ON ce.id=vt.chofer_id LEFT JOIN productos pr ON pr.id=vt.producto_id LEFT JOIN unidades_empresa un ON un.id=vt.unidad_id JOIN choferes_empresa c ON c.id=s.chofer_id
   WHERE ce.user_id=uid AND vt.fecha=s.jornada_date AND vt.estado='completado' AND ce.transport_type IN ('publico','foraneo','taxi_colectivo') GROUP BY c.nombre;
   INSERT INTO terminal_chofer_reportes(owner_id,session_id,jornada_date,report) VALUES(uid,s.id,s.jornada_date,COALESCE(rep,'{}'::jsonb)) ON CONFLICT(session_id) DO NOTHING;
  END IF;
 ELSE RAISE EXCEPTION 'Acción inválida'; END IF;
 RETURN terminal_private.snapshot();
END $$;
CREATE OR REPLACE FUNCTION terminal_private.scan(_qard text,_viaje uuid,_lat double precision,_lng double precision) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,terminal_private AS $$
DECLARE uid uuid:=auth.uid(); s terminal_chofer_sesiones%ROWTYPE; r jsonb; err text;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'unauthorized'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,761));
 SELECT ss.* INTO s FROM terminal_chofer_sesiones ss JOIN viajes_realizados v ON v.session_id=ss.id WHERE v.id=_viaje AND ss.owner_id=uid AND ss.ended_at IS NULL AND v.estado='en_curso' AND v.producto_id=ss.producto_id AND v.unidad_id=ss.unidad_id;
 IF s.id IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Viaje no autorizado o terminal inactiva'); END IF;
 IF _lat IS NULL OR _lng IS NULL OR abs(_lat)>90 OR abs(_lng)>180 THEN RETURN jsonb_build_object('ok',false,'error','Esperando ubicación GPS'); END IF;
 IF length(_qard)<>16 OR _qard !~ '^[0-9]{16}$' THEN RETURN jsonb_build_object('ok',false,'error','Tarjeta inválida'); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_qard,762));
 r:=public.rpc_qard_scan_foraneo(_qard,_viaje,_lat,_lng);
 IF NOT COALESCE((r->>'ok')::boolean,false) THEN
  err:=CASE WHEN lower(r->>'error') LIKE '%saldo%' THEN 'Saldo insuficiente' WHEN lower(r->>'error') LIKE '%geocerca%' THEN 'Fuera de la parada de cobro' WHEN lower(r->>'error') LIKE '%momento%' OR lower(r->>'error') LIKE '%doble%' THEN 'Tarjeta ya registrada; espera un momento' ELSE 'Tarjeta inválida o no disponible' END;
  RETURN jsonb_build_object('ok',false,'error',err);
 END IF;
 RETURN jsonb_build_object('ok',true,'tipo',r->>'tipo','geocerca',r->>'geocerca');
END $$;
CREATE FUNCTION public.terminal_chofer_snapshot() RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT terminal_private.snapshot() $$;
CREATE FUNCTION public.terminal_chofer_action(_action text,_assignment uuid DEFAULT NULL,_direction text DEFAULT 'AB',_lat double precision DEFAULT NULL,_lng double precision DEFAULT NULL,_session uuid DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT terminal_private.action(_action,_assignment,_direction,_lat,_lng,_session) $$;
CREATE FUNCTION public.terminal_chofer_scan(_qard text,_viaje uuid,_lat double precision,_lng double precision) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT terminal_private.scan(_qard,_viaje,_lat,_lng) $$;
REVOKE ALL ON FUNCTION terminal_private.snapshot(),terminal_private.action(text,uuid,text,double precision,double precision,uuid),terminal_private.scan(text,uuid,double precision,double precision),terminal_private.touch_updated(),public.terminal_chofer_snapshot(),public.terminal_chofer_action(text,uuid,text,double precision,double precision,uuid),public.terminal_chofer_scan(text,uuid,double precision,double precision) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION terminal_private.snapshot(),terminal_private.action(text,uuid,text,double precision,double precision,uuid),terminal_private.scan(text,uuid,double precision,double precision),public.terminal_chofer_snapshot(),public.terminal_chofer_action(text,uuid,text,double precision,double precision,uuid),public.terminal_chofer_scan(text,uuid,double precision,double precision) TO authenticated;
ALTER PUBLICATION supabase_realtime ADD TABLE public.terminal_chofer_sesiones;
