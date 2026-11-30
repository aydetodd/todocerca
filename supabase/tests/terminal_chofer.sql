-- Rollback-only checks. No charges, messages or permanent operational records.
DO $$
DECLARE
 a public.asignaciones_chofer; c public.choferes_empresa; state jsonb; first_session uuid;
 second_session uuid; trip uuid; baseline bigint; report jsonb; before_movements bigint; rejected boolean; old_assignment uuid;
 today date := (now() AT TIME ZONE 'America/Hermosillo')::date;
BEGIN
 IF has_table_privilege('authenticated','public.terminal_chofer_sesiones','INSERT') OR has_table_privilege('authenticated','public.terminal_chofer_sesiones','UPDATE') OR has_table_privilege('authenticated','public.terminal_chofer_sesiones','DELETE') THEN RAISE EXCEPTION 'Client can forge terminal sessions'; END IF;
 IF has_table_privilege('authenticated','public.terminal_chofer_reportes','INSERT') OR has_table_privilege('authenticated','public.terminal_chofer_reportes','UPDATE') OR has_table_privilege('authenticated','public.terminal_chofer_reportes','DELETE') THEN RAISE EXCEPTION 'Client can forge operational reports'; END IF;
 IF has_table_privilege('anon','public.terminal_chofer_sesiones','SELECT') OR has_table_privilege('anon','public.terminal_chofer_reportes','SELECT') THEN RAISE EXCEPTION 'Public can read terminal'; END IF;
 SELECT aa.* INTO a FROM asignaciones_chofer aa JOIN choferes_empresa ce ON ce.id=aa.chofer_id JOIN productos p ON p.id=aa.producto_id JOIN unidades_empresa u ON u.id=aa.unidad_id
 WHERE ce.is_active AND u.is_active AND ce.user_id IS NOT NULL AND ce.proveedor_id=u.proveedor_id AND ce.transport_type=u.transport_type AND aa.fecha<=today
 AND ((ce.transport_type='publico' AND p.route_type IN ('urbana','publica')) OR (ce.transport_type='foraneo' AND p.route_type='foranea') OR (ce.transport_type='taxi_colectivo' AND p.route_type='taxi_colectivo'))
 AND NOT public.cuenta_esta_bloqueada(ce.user_id)
 AND NOT EXISTS(SELECT 1 FROM terminal_chofer_sesiones ss WHERE ss.ended_at IS NULL AND (ss.owner_id=ce.user_id OR ss.unidad_id=u.id))
 AND NOT EXISTS(SELECT 1 FROM viajes_realizados v JOIN choferes_empresa vc ON vc.id=v.chofer_id WHERE v.estado='en_curso' AND (vc.user_id=ce.user_id OR v.unidad_id=u.id))
 ORDER BY aa.fecha DESC,aa.created_at DESC LIMIT 1;
 IF a.id IS NULL THEN RAISE EXCEPTION 'No idle eligible assignment for rollback test'; END IF;
 SELECT * INTO c FROM choferes_empresa WHERE id=a.chofer_id;
 BEGIN
  PERFORM set_config('request.jwt.claim.sub',c.user_id::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',c.user_id,'is_anonymous',false)::text,true);
  SELECT count(*) INTO before_movements FROM qard_movimientos;
  SELECT count(*) INTO baseline FROM viajes_realizados v JOIN choferes_empresa ce ON ce.id=v.chofer_id WHERE ce.user_id=c.user_id AND v.fecha=today AND v.estado='completado' AND ce.transport_type IN ('publico','foraneo','taxi_colectivo');
  state:=public.terminal_chofer_snapshot();
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(state->'options') op WHERE op->>'assignment_id'=a.id::text) THEN RAISE EXCEPTION 'Assigned route missing'; END IF;
  IF state::text ~ 'saldo|monto|qard_number|precio|retiro_' THEN RAISE EXCEPTION 'Financial fields in terminal snapshot'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(state->'options') op JOIN asignaciones_chofer shown ON shown.id=(op->>'assignment_id')::uuid WHERE shown.fecha<>(SELECT max(current_assignment.fecha) FROM asignaciones_chofer current_assignment WHERE current_assignment.chofer_id=shown.chofer_id AND current_assignment.fecha<=today)) THEN RAISE EXCEPTION 'Historic assignments exposed'; END IF;
  SELECT id INTO old_assignment FROM asignaciones_chofer WHERE chofer_id=a.chofer_id AND fecha<a.fecha LIMIT 1;
  IF old_assignment IS NULL THEN INSERT INTO asignaciones_chofer(chofer_id,producto_id,unidad_id,fecha,asignado_por) VALUES(a.chofer_id,a.producto_id,a.unidad_id,a.fecha-1,a.asignado_por) RETURNING id INTO old_assignment; END IF;
  rejected:=false;
  BEGIN PERFORM public.terminal_chofer_action('start',old_assignment,'AB'); EXCEPTION WHEN OTHERS THEN rejected:=true; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Historic assignment can start'; END IF;
  rejected:=false;
  BEGIN PERFORM public.terminal_chofer_action('start',gen_random_uuid(),'AB'); EXCEPTION WHEN OTHERS THEN rejected:=true; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Unassigned route accepted'; END IF;
  state:=public.terminal_chofer_action('start',a.id,'BA'); first_session:=(state->'session'->>'id')::uuid;
  IF first_session IS NULL OR state->'session'->>'direccion'<>'BA' THEN RAISE EXCEPTION 'Start/direction not saved'; END IF;
  state:=public.terminal_chofer_action('start',a.id,'AB');
  IF (state->'session'->>'id')::uuid<>first_session OR state->'session'->>'direccion'<>'BA' THEN RAISE EXCEPTION 'Active direction changed or start duplicated'; END IF;
  SELECT id INTO trip FROM viajes_realizados WHERE session_id=first_session AND estado='en_curso';
  IF trip IS NULL OR NOT EXISTS(SELECT 1 FROM viajes_realizados WHERE id=trip AND jornada_date=today AND session_id=first_session) THEN RAISE EXCEPTION 'Trip missing session/calendar date'; END IF;
  UPDATE viajes_realizados SET fecha=today-1,jornada_date=today-1 WHERE id=trip;
  state:=public.terminal_chofer_snapshot();
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(state->'trips') shown WHERE shown->>'id'=trip::text) THEN RAISE EXCEPTION 'Active trip hidden after midnight'; END IF;
  UPDATE viajes_realizados SET fecha=today,jornada_date=today WHERE id=trip;
  state:=public.terminal_chofer_scan('invalid',trip,29,-111);
  IF (state->>'ok')::boolean OR state::text ~ 'saldo|monto|precio|qard_number' THEN RAISE EXCEPTION 'Invalid card approved or money exposed'; END IF;
  rejected:=false;
  BEGIN PERFORM public.terminal_chofer_action('stop',_session=>gen_random_uuid()); EXCEPTION WHEN OTHERS THEN rejected:=true; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Wrong session can stop trip'; END IF;
  state:=public.terminal_chofer_action('stop',_session=>first_session);
  IF state->'session'<>'null'::jsonb THEN RAISE EXCEPTION 'Stop not persisted'; END IF;
  SELECT r.report INTO report FROM terminal_chofer_reportes r WHERE r.session_id=first_session;
  IF (report->>'total_trips')::bigint<>baseline+1 THEN RAISE EXCEPTION 'First stop not daily accumulated'; END IF;
  SELECT (option->>'assignment_id')::uuid INTO a.id FROM jsonb_array_elements(state->'options') option WHERE option->>'chofer_id'=a.chofer_id::text AND option->>'producto_id'=a.producto_id::text AND option->>'unidad_id'=a.unidad_id::text;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Current assignment missing after stop'; END IF;
  state:=public.terminal_chofer_action('start',a.id,'AB'); second_session:=(state->'session'->>'id')::uuid;
  IF second_session=first_session THEN RAISE EXCEPTION 'Second activation reused session'; END IF;
  PERFORM public.terminal_chofer_action('stop',_session=>second_session);
  PERFORM public.terminal_chofer_action('stop',_session=>second_session);
  SELECT r.report INTO report FROM terminal_chofer_reportes r WHERE r.session_id=second_session;
  IF (report->>'total_trips')::bigint<>baseline+2 THEN RAISE EXCEPTION 'Second stop lost morning session'; END IF;
  IF (SELECT count(*) FROM terminal_chofer_reportes WHERE session_id=second_session)<>1 THEN RAISE EXCEPTION 'Duplicate report on retry'; END IF;
  IF report::text ~ 'saldo|monto|precio|efectivo|qard_number' THEN RAISE EXCEPTION 'Money or passenger data in report'; END IF;
  PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  state:=public.terminal_chofer_scan('0000000000000000',trip,29,-111);
  IF (state->>'ok')::boolean THEN RAISE EXCEPTION 'Other user scanned driver trip'; END IF;
  PERFORM set_config('request.jwt.claim.sub',c.user_id::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',c.user_id,'is_anonymous',true)::text,true);
  rejected:=false;
  BEGIN PERFORM public.terminal_chofer_snapshot(); EXCEPTION WHEN OTHERS THEN rejected:=true; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Anonymous account admitted'; END IF;
  IF (SELECT count(*) FROM qard_movimientos)<>before_movements THEN RAISE EXCEPTION 'Operational test changed financial ledger'; END IF;
  RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='Rollback terminal test';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN RAISE NOTICE 'PASS: access, assigned families, start/stop, locked direction, session/date, no financial fields, daily accumulation, retries and anonymous rejection; all operational fixtures rolled back.';
 END;
END $$;