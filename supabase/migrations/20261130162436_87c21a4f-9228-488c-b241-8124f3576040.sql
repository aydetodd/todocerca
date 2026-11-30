CREATE OR REPLACE FUNCTION terminal_private.sync_assignment(_owner uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,terminal_private AS $$
DECLARE sess terminal_chofer_sesiones%ROWTYPE; driver choferes_empresa%ROWTYPE; assigned asignaciones_chofer%ROWTYPE; unit_row unidades_empresa%ROWTYPE; route_row productos%ROWTYPE; today date:=(now() AT TIME ZONE 'America/Hermosillo')::date;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(_owner::text,761));
 SELECT * INTO sess FROM terminal_chofer_sesiones WHERE owner_id=_owner AND ended_at IS NULL FOR UPDATE;
 IF sess.id IS NULL THEN RETURN NULL; END IF;
 SELECT * INTO driver FROM choferes_empresa WHERE id=sess.chofer_id AND user_id=_owner AND is_active;
 SELECT * INTO assigned FROM asignaciones_chofer WHERE chofer_id=driver.id AND fecha<=today ORDER BY fecha DESC,created_at DESC,id LIMIT 1;
 SELECT * INTO unit_row FROM unidades_empresa WHERE id=assigned.unidad_id AND is_active;
 SELECT * INTO route_row FROM productos WHERE id=assigned.producto_id AND is_available AND is_mobile;
 IF driver.id IS NULL OR assigned.id IS NULL OR unit_row.id IS NULL OR route_row.id IS NULL
 OR driver.proveedor_id IS DISTINCT FROM unit_row.proveedor_id OR driver.proveedor_id IS DISTINCT FROM route_row.proveedor_id
 OR driver.transport_type IS DISTINCT FROM unit_row.transport_type
 OR NOT ((driver.transport_type='publico' AND route_row.route_type IN ('urbana','publica')) OR (driver.transport_type='foraneo' AND route_row.route_type='foranea') OR (driver.transport_type='taxi_colectivo' AND route_row.route_type='taxi_colectivo')) THEN
 RETURN 'El concesionario debe confirmar una ruta y unidad vigentes.';
 END IF;
 IF sess.producto_id=assigned.producto_id AND sess.unidad_id=assigned.unidad_id THEN RETURN NULL; END IF;
 -- A recorded journey retains its route/unit and all settled passenger operations.
 IF EXISTS(SELECT 1 FROM viajes_realizados vt WHERE vt.session_id=sess.id AND vt.estado='en_curso' AND
  (COALESCE(vt.pasajeros_subidos,0)>0 OR EXISTS(SELECT 1 FROM qard_viajes_pasajero qp WHERE qp.viaje_id=vt.id))) THEN
 RETURN 'La nueva asignación se aplicará al terminar el viaje en curso.';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(assigned.unidad_id::text,761));
 IF EXISTS(SELECT 1 FROM terminal_chofer_sesiones other_session WHERE other_session.unidad_id=assigned.unidad_id AND other_session.ended_at IS NULL AND other_session.id<>sess.id)
 OR EXISTS(SELECT 1 FROM viajes_realizados other_trip WHERE other_trip.unidad_id=assigned.unidad_id AND other_trip.estado='en_curso' AND other_trip.session_id IS DISTINCT FROM sess.id) THEN
 RETURN 'La unidad asignada está operando con otro chofer.';
 END IF;
 UPDATE terminal_chofer_sesiones SET producto_id=assigned.producto_id,unidad_id=assigned.unidad_id WHERE id=sess.id;
 UPDATE viajes_realizados SET producto_id=assigned.producto_id,unidad_id=assigned.unidad_id WHERE session_id=sess.id AND estado='en_curso';
 UPDATE profiles SET route_name=route_row.nombre,active_route_producto_id=route_row.id,active_chofer_id=driver.id,active_unidad_id=unit_row.id,active_transport_type=driver.transport_type WHERE user_id=_owner;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION terminal_private.sync_assignment(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION terminal_private.assignment_changed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,terminal_private AS $$
DECLARE driver_owner uuid;
BEGIN
 SELECT user_id INTO driver_owner FROM choferes_empresa WHERE id=NEW.chofer_id;
 IF driver_owner IS NOT NULL THEN PERFORM terminal_private.sync_assignment(driver_owner); END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION terminal_private.assignment_changed() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER terminal_assignment_sync AFTER INSERT OR UPDATE OF producto_id,unidad_id ON public.asignaciones_chofer FOR EACH ROW EXECUTE FUNCTION terminal_private.assignment_changed();

DO $$ DECLARE def text;
BEGIN
 def:=pg_get_functiondef('terminal_private.action(text,uuid,text,double precision,double precision,uuid)'::regprocedure);
 IF position('JOIN choferes_empresa c ON c.id=s.chofer_id' IN def)=0 THEN RAISE EXCEPTION 'Report patch source not found'; END IF;
 def:=replace(def,'''driver'',c.nombre','''driver'',report_driver.nombre');
 def:=replace(def,'JOIN choferes_empresa c ON c.id=s.chofer_id','JOIN choferes_empresa report_driver ON report_driver.id=s.chofer_id');
 def:=replace(def,'GROUP BY c.nombre','GROUP BY report_driver.nombre');
 -- Reconcile before GPS writes; stop continues to use the owner's confirmed session.
 def:=replace(def,'PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,761));','PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,761)); IF _action=''tick'' THEN PERFORM terminal_private.sync_assignment(uid); END IF;');
 -- On arrival, adopt pending assignments before starting the following journey.
 def:=replace(def,'UPDATE terminal_chofer_sesiones SET direccion=s.direccion WHERE id=s.id;','UPDATE terminal_chofer_sesiones SET direccion=s.direccion WHERE id=s.id; PERFORM terminal_private.sync_assignment(uid); SELECT * INTO s FROM terminal_chofer_sesiones WHERE id=s.id;');
 EXECUTE def;
 def:=pg_get_functiondef('terminal_private.snapshot()'::regprocedure);
 def:=replace(def,'sess jsonb;','sess jsonb; assignment_notice text;');
 def:=replace(def,'SELECT to_jsonb(s) INTO sess','assignment_notice:=terminal_private.sync_assignment(uid); SELECT to_jsonb(s) INTO sess');
 def:=replace(def,'''jornada_date'',today);','''jornada_date'',today,''assignment_notice'',assignment_notice);');
 EXECUTE def;
 -- Manual route changes must persist today, including when the previous assignment is from yesterday.
 def:=pg_get_functiondef('terminal_private.switch_route(uuid,uuid,text,double precision,double precision)'::regprocedure);
 IF position('UPDATE asignaciones_chofer SET producto_id=p.id WHERE chofer_id=c.id AND fecha=today;' IN def)=0 THEN RAISE EXCEPTION 'Route patch source not found'; END IF;
 def:=replace(def,'UPDATE asignaciones_chofer SET producto_id=p.id WHERE chofer_id=c.id AND fecha=today;',
 'UPDATE asignaciones_chofer SET producto_id=p.id WHERE chofer_id=c.id AND fecha=today;
 IF NOT FOUND THEN INSERT INTO asignaciones_chofer(chofer_id,producto_id,unidad_id,fecha,asignado_por) SELECT c.id,p.id,s.unidad_id,today,aa.asignado_por FROM asignaciones_chofer aa WHERE aa.chofer_id=c.id AND aa.fecha<=today ORDER BY aa.fecha DESC,aa.created_at DESC,aa.id LIMIT 1; END IF;');
 EXECUTE def;
END $$;