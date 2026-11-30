-- Uses X men's existing assignment; all operational test changes roll back.
DO $$
DECLARE
 uid uuid := 'b4eca221-e095-490b-abb5-2da29e3bfef0';
 driver_id uuid := 'ca97c9ad-a89f-4ecb-93a1-557bacb36316';
 route1 uuid := 'd22d1dc4-1a40-4d06-9e8f-75dd2245b83d';
 route3 uuid := '61185230-a904-4413-ad27-cba71bcb3e05';
 today date := (now() AT TIME ZONE 'America/Hermosillo')::date;
 test_session uuid; assignment_id uuid; trip_id uuid; state jsonb;
 settled_before jsonb; passengers_before jsonb; passengers_after jsonb;
BEGIN
 BEGIN
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub',uid,'role','authenticated')::text,true);
  SELECT jsonb_agg(to_jsonb(v) ORDER BY v.id) INTO settled_before FROM viajes_realizados v WHERE v.chofer_id=driver_id AND v.estado='completado';
  SELECT jsonb_agg(to_jsonb(qp) ORDER BY qp.id) INTO passengers_before FROM qard_viajes_pasajero qp JOIN viajes_realizados v ON v.id=qp.viaje_id WHERE v.chofer_id=driver_id;
  SELECT id INTO test_session FROM terminal_chofer_sesiones WHERE owner_id=uid AND ended_at IS NULL;
  IF test_session IS NOT NULL THEN
   -- Reproduces the exact previously failing stop/report path.
   state := public.terminal_chofer_action(_action=>'stop',_session=>test_session);
   IF state->'session' <> 'null'::jsonb THEN RAISE EXCEPTION 'Stop did not confirm inactive state'; END IF;
  END IF;
  SELECT jsonb_agg(to_jsonb(qp) ORDER BY qp.id) INTO passengers_after FROM qard_viajes_pasajero qp JOIN viajes_realizados v ON v.id=qp.viaje_id WHERE v.chofer_id=driver_id;
  IF passengers_before IS DISTINCT FROM passengers_after THEN RAISE EXCEPTION 'Stop changed passenger operations'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(COALESCE(settled_before,'[]'::jsonb)) original
   WHERE NOT EXISTS(SELECT 1 FROM viajes_realizados v WHERE to_jsonb(v)=original)) THEN RAISE EXCEPTION 'Changed settled journey'; END IF;
  SELECT id INTO assignment_id FROM asignaciones_chofer WHERE chofer_id=driver_id AND fecha<=today ORDER BY fecha DESC,created_at DESC,id LIMIT 1;
  state:=public.terminal_chofer_start_route(assignment_id,route1,'AB');
  test_session:=(state->'session'->>'id')::uuid;
  IF test_session IS NULL THEN RAISE EXCEPTION 'Start did not return a session'; END IF;
  SELECT id INTO assignment_id FROM asignaciones_chofer WHERE chofer_id=driver_id AND fecha=today;
  SELECT id INTO trip_id FROM viajes_realizados v WHERE v.session_id=test_session AND v.estado='en_curso';
  -- A concesionario's assignment event immediately updates an unrecorded journey.
  UPDATE asignaciones_chofer SET producto_id=route3 WHERE id=assignment_id;
  IF NOT EXISTS(SELECT 1 FROM terminal_chofer_sesiones WHERE id=test_session AND producto_id=route3) THEN RAISE EXCEPTION 'Assignment trigger did not sync route'; END IF;
  IF NOT EXISTS(SELECT 1 FROM profiles WHERE user_id=uid AND active_route_producto_id=route3) THEN RAISE EXCEPTION 'Public location profile did not sync'; END IF;
  IF NOT EXISTS(SELECT 1 FROM viajes_realizados WHERE id=trip_id AND producto_id=route3) THEN RAISE EXCEPTION 'Unrecorded journey did not sync'; END IF;
  -- An occupied journey must not be rewritten by a later assignment.
  UPDATE viajes_realizados SET pasajeros_subidos=1 WHERE id=trip_id;
  UPDATE asignaciones_chofer SET producto_id=route1 WHERE id=assignment_id;
  state:=public.terminal_chofer_snapshot();
  IF state->'session'->>'producto_id'<>route3::text OR state->>'assignment_notice' IS NULL THEN RAISE EXCEPTION 'Recorded journey was not protected'; END IF;
  UPDATE viajes_realizados SET pasajeros_subidos=0 WHERE id=trip_id;
  state:=public.terminal_chofer_snapshot();
  IF state->'session'->>'producto_id'<>route1::text THEN RAISE EXCEPTION 'Pending assignment not reconciled'; END IF;
  -- A manual switch must persist even without an assignment row for today.
  DELETE FROM asignaciones_chofer WHERE id=assignment_id;
  state:=public.terminal_chofer_switch_route(test_session,route3,'BA');
  IF NOT EXISTS(SELECT 1 FROM asignaciones_chofer WHERE chofer_id=driver_id AND fecha=today AND producto_id=route3) THEN RAISE EXCEPTION 'Manual switch was not persisted today'; END IF;
  IF state->'session'->>'producto_id'<>route3::text THEN RAISE EXCEPTION 'Manual switch reverted to yesterday'; END IF;
  -- A different caller cannot mutate this session.
  PERFORM set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
  PERFORM public.terminal_chofer_action(_action=>'stop',_session=>test_session);
  IF NOT EXISTS(SELECT 1 FROM terminal_chofer_sesiones WHERE id=test_session AND ended_at IS NULL) THEN RAISE EXCEPTION 'Different owner stopped session'; END IF;
  RAISE EXCEPTION USING ERRCODE='P9001',MESSAGE='Rollback successful test';
 EXCEPTION WHEN SQLSTATE 'P9001' THEN NULL;
 END;
END $$;
SELECT 'PASS: stop/report, realtime route/profile, recorded-trip protection, today persistence, owner isolation; all test changes rolled back' AS result;