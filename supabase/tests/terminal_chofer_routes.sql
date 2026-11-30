-- Regression checks against the assigned driver; every write is rolled back.
DO $$
DECLARE
 uid uuid:='b4eca221-e095-490b-abb5-2da29e3bfef0'; driver uuid:='ca97c9ad-a89f-4ecb-93a1-557bacb36316';
 company uuid:='03bb45ae-3818-44d9-9e31-f72529cb92e3'; unit uuid:='899ec0dd-525d-401a-b238-e056624484a5';
 route3 uuid:='61185230-a904-4413-ad27-cba71bcb3e05'; route1 uuid:='6cd69a2a-9ccd-4c09-92db-cadf4070d020';
 a uuid; oldtrip uuid; nowtrip uuid; session uuid; state jsonb; rejected boolean; before_count bigint; before_ledger bigint;
 today date:=(now() AT TIME ZONE 'America/Hermosillo')::date;
BEGIN
 BEGIN
  PERFORM set_config('request.jwt.claim.sub',uid::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',uid,'is_anonymous',false)::text,true);
  SELECT count(*) INTO before_ledger FROM qard_movimientos;
  state:=public.terminal_chofer_snapshot();
  IF jsonb_array_length(state->'options')<>11 THEN RAISE EXCEPTION 'Expected 11 real urban routes for City Traffic'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(state->'options') op WHERE op->>'business_name'<>'City Traffic' OR op->>'descripcion'<>'S a ia 98' OR op->>'unidad_id'<>unit::text OR op->>'route_type'<>'urbana') THEN RAISE EXCEPTION 'Company, unit description or family incorrect'; END IF;
  IF state::text ~ 'saldo|monto|qard_number|precio' THEN RAISE EXCEPTION 'Snapshot leaks financial data'; END IF;
  SELECT aa.id INTO a FROM asignaciones_chofer aa WHERE aa.chofer_id=driver AND aa.fecha<=today ORDER BY aa.fecha DESC,aa.created_at DESC,aa.id LIMIT 1;
  rejected:=false;
  BEGIN PERFORM public.terminal_chofer_start_route(a,'e90bd3f1-1798-4332-b4fc-92db0e464203','AB'); EXCEPTION WHEN OTHERS THEN rejected:=true; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Foreign route accepted by urban driver'; END IF;
  rejected:=false;
  BEGIN PERFORM public.terminal_chofer_start_route(gen_random_uuid(),route1,'AB'); EXCEPTION WHEN OTHERS THEN rejected:=true; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Unassigned identity accepted'; END IF;
  -- Fixtures are isolated inside this rollback-only subtransaction.
  UPDATE viajes_realizados v SET estado='cancelado' FROM choferes_empresa ce WHERE ce.id=v.chofer_id AND ce.user_id=uid AND v.estado='en_curso';
  INSERT INTO viajes_realizados(chofer_id,unidad_id,producto_id,fecha,numero_viaje,inicio_at,estado,direccion) VALUES(driver,unit,route3,today-1,999,now()-interval '1 day','en_curso','AB') RETURNING id INTO oldtrip;
  INSERT INTO qard_viajes_pasajero(qard_number,viaje_id,producto_id,unidad_id,chofer_id) VALUES('0000000000000000',oldtrip,route3,unit,driver);
  rejected:=false;
  BEGIN PERFORM public.terminal_chofer_start_route(a,route3,'AB'); EXCEPTION WHEN OTHERS THEN rejected:=true; END;
  IF NOT rejected OR (SELECT estado FROM viajes_realizados WHERE id=oldtrip)<>'en_curso' THEN RAISE EXCEPTION 'Pending exit silently closed'; END IF;
  UPDATE qard_viajes_pasajero SET estado='cerrado' WHERE viaje_id=oldtrip;
  INSERT INTO viajes_realizados(chofer_id,unidad_id,producto_id,fecha,numero_viaje,inicio_at,estado,direccion) VALUES(driver,unit,route3,today,1000,now()-interval '10 minutes','en_curso','BA') RETURNING id INTO nowtrip;
  SELECT count(*) INTO before_count FROM viajes_realizados;
  state:=public.terminal_chofer_start_route(a,route3,'AB'); session:=(state->'session'->>'id')::uuid;
  IF session IS NULL OR state->'session'->>'direccion'<>'BA' THEN RAISE EXCEPTION 'Current trip not adopted with its direction'; END IF;
  IF (SELECT count(*) FROM viajes_realizados)<>before_count THEN RAISE EXCEPTION 'Resume manufactured another trip'; END IF;
  IF (SELECT session_id FROM viajes_realizados WHERE id=nowtrip) IS DISTINCT FROM session THEN RAISE EXCEPTION 'Existing trip lost'; END IF;
  IF NOT EXISTS(SELECT 1 FROM viajes_realizados WHERE id=oldtrip AND estado='cancelado' AND fin_at IS NULL) THEN RAISE EXCEPTION 'Abandoned trip marked as completed or duration invented'; END IF;
  state:=public.terminal_chofer_start_route(a,route3,'AB');
  IF (state->'session'->>'id')::uuid IS DISTINCT FROM session THEN RAISE EXCEPTION 'Retry duplicated session'; END IF;
  PERFORM public.terminal_chofer_action('stop',_session=>session);
  state:=public.terminal_chofer_start_route(a,route1,'AB');
  IF state->'session'->>'producto_id'<>route1::text OR state->'session'->>'unidad_id'<>unit::text THEN RAISE EXCEPTION 'Route selection changed fixed unit or failed to persist'; END IF;
  IF NOT EXISTS(SELECT 1 FROM profiles WHERE user_id=uid AND active_route_producto_id=route1 AND active_unidad_id=unit) THEN RAISE EXCEPTION 'Normal app assignment not synchronized'; END IF;
  PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  rejected:=false;
  BEGIN PERFORM public.terminal_chofer_start_route(a,route3,'AB'); EXCEPTION WHEN OTHERS THEN rejected:=true; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Different account can operate assigned unit'; END IF;
  IF (SELECT count(*) FROM qard_movimientos)<>before_ledger THEN RAISE EXCEPTION 'Test changed financial ledger'; END IF;
  RAISE EXCEPTION SQLSTATE 'Z0001' USING MESSAGE='Rollback route test';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN RAISE NOTICE 'PASS: 11 real routes, company/unit, family/owner rejection, pending exits, prior-day cancellation, current-trip adoption, idempotency, fixed unit, persisted route, unchanged ledger; all test writes rolled back.';
 END;
END $$;