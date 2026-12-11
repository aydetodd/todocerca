DO $verify$
DECLARE denied boolean:=false; candidate uuid;
BEGIN
 IF (attendance_private.time_bank_schedule('2026-12-12T00:10:00-07:00','{"working_days":[5],"day_schedules":[{"day":5,"start_time":"22:00","end_time":"06:00"}]}'::jsonb)->>'workday')::date<>'2026-12-11' THEN RAISE EXCEPTION 'Turno nocturno cambió de fecha'; END IF;
 IF attendance_private.weekly_limit_cap('2026-12-31')<>48 OR attendance_private.weekly_limit_cap('2027-01-01')<>46 THEN RAISE EXCEPTION 'Límites semanales alterados'; END IF;
 SELECT user_id INTO candidate FROM public.profiles LIMIT 1;
 IF candidate IS NULL THEN RAISE EXCEPTION 'Falta una cuenta para probar aislamiento'; END IF;
 BEGIN
  PERFORM set_config('request.jwt.claim.sub',candidate::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',candidate,'is_anonymous',false)::text,true);
  PERFORM public.attendance_command(gen_random_uuid(),'approve_time_bank',jsonb_build_object('entry_id',gen_random_uuid()),gen_random_uuid());
 EXCEPTION WHEN insufficient_privilege THEN denied:=true;
 END;
 IF NOT denied THEN RAISE EXCEPTION 'Aprobación ajena aceptada'; END IF;
 IF has_function_privilege('authenticated','attendance_private.time_bank_approve(uuid,jsonb,uuid)','EXECUTE') OR has_function_privilege('authenticated','attendance_private.time_bank_context()','EXECUTE') THEN RAISE EXCEPTION 'Cliente puede invocar cálculo o aprobación internos'; END IF;
 RAISE NOTICE 'PASS: nocturno, límites 48/46 y aprobación empresa ajena rechazada';
END $verify$;