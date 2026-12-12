-- Pruebas reversibles de políticas del Reloj. No conservan datos ni hacen compras.
-- Caso 1: regla propia 300 minutos, factores 2.5/4; 541 = 300 + 241.
BEGIN;
DO $$
DECLARE owner uuid; c uuid; a uuid; sl uuid; s uuid; e uuid; entry_row public.attendance_events; exit_row public.attendance_events;
BEGIN
 SELECT p.user_id INTO owner FROM public.profiles p LEFT JOIN public.attendance_companies ac ON ac.owner_id=p.user_id WHERE ac.id IS NULL ORDER BY p.created_at LIMIT 1;
 IF owner IS NULL THEN RAISE EXCEPTION 'No hay un usuario libre para la prueba temporal'; END IF;
 INSERT INTO public.attendance_companies(owner_id,name,holder_name,rfc,address,test_mode,entry_grace_minutes,break_grace_minutes,return_grace_minutes,exit_grace_minutes,weekly_double_overtime_limit_minutes,overtime_double_factor,overtime_triple_factor)
 VALUES(owner,'QA POLITICAS TEMPORAL','Titular temporal','AAA010101AA0','Dirección temporal',true,20,10,8,0,300,2.5,4) RETURNING id INTO c;
 INSERT INTO public.attendance_axes(company_id,ordinal,principal_number) VALUES(c,1,'5226039999999900') RETURNING id INTO a;
 INSERT INTO public.attendance_slots(company_id,axis_id,position,sub_index,card_number,paid_at) VALUES(c,a,1,11,'5226039999999911',now()) RETURNING id INTO sl;
 INSERT INTO public.attendance_shifts(company_id,name,start_time,end_time,working_days,day_schedules,use_company_grace_policy,is_test)
 VALUES(c,'Turno temporal','08:00','18:00',ARRAY[1],'[{"day":1,"start_time":"08:00","end_time":"18:00","break_start":null,"break_end":null}]'::jsonb,true,true) RETURNING id INTO s;
 INSERT INTO public.attendance_employees(company_id,slot_id,name,rfc,position,department,shift_id,is_test) VALUES(c,sl,'Empleado temporal','QAAA010101000','Prueba','QA',s,true) RETURNING id INTO e;
 INSERT INTO public.attendance_events(company_id,employee_id,actor_id,action,occurred_at,operation_key,is_test) VALUES(c,e,owner,'entry','2026-12-07T08:00:00-07:00',gen_random_uuid(),true) RETURNING * INTO entry_row;
 IF (entry_row.employee_snapshot->'shift'->>'entry_grace_minutes')::integer<>20 OR (entry_row.employee_snapshot->'shift'->>'exit_grace_minutes')::integer<>0 THEN RAISE EXCEPTION 'La política global no se selló en la entrada'; END IF;
 INSERT INTO public.attendance_events(company_id,employee_id,actor_id,action,occurred_at,operation_key,is_test) VALUES(c,e,owner,'exit','2026-12-08T03:01:00-07:00',gen_random_uuid(),true) RETURNING * INTO exit_row;
 IF exit_row.automatic_overtime_minutes<>541 THEN RAISE EXCEPTION 'Extra esperado 541, obtenido %',exit_row.automatic_overtime_minutes; END IF;
 IF exit_row.overtime_double_minutes<>300 OR exit_row.overtime_triple_minutes<>241 THEN RAISE EXCEPTION 'Desglose incorrecto: % + %',exit_row.overtime_double_minutes,exit_row.overtime_triple_minutes; END IF;
 IF exit_row.overtime_double_limit_minutes<>300 OR exit_row.overtime_double_factor<>2.5 OR exit_row.overtime_triple_factor<>4 THEN RAISE EXCEPTION 'La regla propia no quedó sellada'; END IF;
 RAISE NOTICE 'PASS: global 20/0; 541 = 300 primer tramo + 241 excedente; factores 2.5/4 sellados';
END $$;
ROLLBACK;

-- Caso 2: guardado idempotente, turno con excepción y base 540/2/3; 541 = 540 + 1.
BEGIN;
DO $$
DECLARE owner uuid; c uuid; a uuid; sl uuid; s uuid; e uuid; k uuid:=gen_random_uuid(); res1 jsonb; res2 jsonb; entry_row public.attendance_events; exit_row public.attendance_events; payload jsonb;
BEGIN
 SELECT p.user_id INTO owner FROM public.profiles p LEFT JOIN public.attendance_companies ac ON ac.owner_id=p.user_id WHERE ac.id IS NULL ORDER BY p.created_at LIMIT 1;
 IF owner IS NULL THEN RAISE EXCEPTION 'No hay un usuario libre para la prueba temporal'; END IF;
 INSERT INTO public.attendance_companies(owner_id,name,holder_name,rfc,address,test_mode) VALUES(owner,'QA POLITICAS BASE TEMPORAL','Titular temporal','AAA010101AA0','Dirección temporal',true) RETURNING id INTO c;
 PERFORM set_config('request.jwt.claims',json_build_object('sub',owner)::text,true);
 payload:='{"entry_grace_minutes":20,"break_grace_minutes":10,"return_grace_minutes":8,"exit_grace_minutes":0,"weekly_double_overtime_limit_minutes":540,"overtime_double_factor":2,"overtime_triple_factor":3}'::jsonb;
 res1:=public.attendance_command(c,'save_grace_policy',payload,k); res2:=public.attendance_command(c,'save_grace_policy',payload,k);
 IF res1<>res2 OR (SELECT count(*) FROM public.attendance_receipts WHERE company_id=c AND operation_key=k)<>1 THEN RAISE EXCEPTION 'El guardado global no fue idempotente'; END IF;
 PERFORM set_config('request.jwt.claims','{}',true);
 INSERT INTO public.attendance_axes(company_id,ordinal,principal_number) VALUES(c,1,'5226039999999800') RETURNING id INTO a;
 INSERT INTO public.attendance_slots(company_id,axis_id,position,sub_index,card_number,paid_at) VALUES(c,a,1,11,'5226039999999811',now()) RETURNING id INTO sl;
 INSERT INTO public.attendance_shifts(company_id,name,start_time,end_time,working_days,day_schedules,use_company_grace_policy,entry_grace_minutes,exit_grace_minutes,is_test)
 VALUES(c,'Turno propio temporal','08:00','18:00',ARRAY[1],'[{"day":1,"start_time":"08:00","end_time":"18:00","break_start":null,"break_end":null}]'::jsonb,false,5,0,true) RETURNING id INTO s;
 INSERT INTO public.attendance_employees(company_id,slot_id,name,rfc,position,department,shift_id,is_test) VALUES(c,sl,'Empleado temporal','QAAA010101000','Prueba','QA',s,true) RETURNING id INTO e;
 INSERT INTO public.attendance_events(company_id,employee_id,actor_id,action,occurred_at,operation_key,is_test) VALUES(c,e,owner,'entry','2026-12-07T08:00:00-07:00',gen_random_uuid(),true) RETURNING * INTO entry_row;
 IF (entry_row.employee_snapshot->'shift'->>'entry_grace_minutes')::integer<>5 THEN RAISE EXCEPTION 'La tolerancia propia no sustituyó la global'; END IF;
 UPDATE public.attendance_companies SET entry_grace_minutes=30 WHERE id=c;
 IF (entry_row.employee_snapshot->'shift'->>'entry_grace_minutes')::integer<>5 THEN RAISE EXCEPTION 'El historial cambió al editar la política'; END IF;
 INSERT INTO public.attendance_events(company_id,employee_id,actor_id,action,occurred_at,operation_key,is_test) VALUES(c,e,owner,'exit','2026-12-08T03:01:00-07:00',gen_random_uuid(),true) RETURNING * INTO exit_row;
 IF exit_row.automatic_overtime_minutes<>541 OR exit_row.overtime_double_minutes<>540 OR exit_row.overtime_triple_minutes<>1 THEN RAISE EXCEPTION 'Caso base incorrecto: % = % + %',exit_row.automatic_overtime_minutes,exit_row.overtime_double_minutes,exit_row.overtime_triple_minutes; END IF;
 IF exit_row.overtime_double_factor<>2 OR exit_row.overtime_triple_factor<>3 THEN RAISE EXCEPTION 'Factores base incorrectos'; END IF;
 RAISE NOTICE 'PASS: guardado idempotente; turno propio 5; 541 = 540 + 1; historial intacto';
END $$;
ROLLBACK;

-- Caso 3: el mismo guardado protegido que usa la pantalla conserva la excepción del turno.
BEGIN;
DO $$
DECLARE owner uuid; c uuid; a uuid; sl uuid; s uuid; e uuid; entry_row public.attendance_events; exit_row public.attendance_events; shift_payload jsonb; saved jsonb;
BEGIN
 SELECT p.user_id INTO owner FROM public.profiles p LEFT JOIN public.attendance_companies ac ON ac.owner_id=p.user_id WHERE ac.id IS NULL ORDER BY p.created_at LIMIT 1;
 IF owner IS NULL THEN RAISE EXCEPTION 'No hay un usuario libre para la prueba temporal'; END IF;
 INSERT INTO public.attendance_companies(owner_id,name,holder_name,rfc,address,test_mode,entry_grace_minutes,exit_grace_minutes) VALUES(owner,'QA GUARDADO TURNO TEMPORAL','Titular temporal','AAA010101AA0','Dirección temporal',true,20,15) RETURNING id INTO c;
 PERFORM set_config('request.jwt.claims',json_build_object('sub',owner)::text,true);
 shift_payload:='{"name":"Turno propio temporal","start_time":"08:00","end_time":"18:00","break_start":null,"break_end":null,"automatic_break":false,"rest_weekday":0,"bank_policy":"strict","use_company_grace_policy":false,"entry_grace_minutes":5,"break_grace_minutes":10,"return_grace_minutes":8,"exit_grace_minutes":0,"template_hours":null,"free_rest":null,"weekly_limit_hours":48,"working_days":[1],"day_schedules":[{"day":1,"start_time":"08:00","end_time":"18:00","break_start":null,"break_end":null,"verification_times":[]}]}'::jsonb;
 saved:=public.attendance_command(c,'save_shift',shift_payload,gen_random_uuid()); s:=(saved->>'id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM public.attendance_shifts WHERE id=s AND company_id=c AND NOT use_company_grace_policy AND entry_grace_minutes=5 AND break_grace_minutes=10 AND return_grace_minutes=8 AND exit_grace_minutes=0) THEN RAISE EXCEPTION 'El guardado completo del turno no conservó sus políticas'; END IF;
 PERFORM set_config('request.jwt.claims','{}',true);
 INSERT INTO public.attendance_axes(company_id,ordinal,principal_number) VALUES(c,1,'5226039999999700') RETURNING id INTO a;
 INSERT INTO public.attendance_slots(company_id,axis_id,position,sub_index,card_number,paid_at) VALUES(c,a,1,11,'5226039999999711',now()) RETURNING id INTO sl;
 INSERT INTO public.attendance_employees(company_id,slot_id,name,rfc,position,department,shift_id,is_test) VALUES(c,sl,'Empleado temporal','QAAA010101000','Prueba','QA',s,true) RETURNING id INTO e;
 INSERT INTO public.attendance_events(company_id,employee_id,actor_id,action,occurred_at,operation_key,is_test) VALUES(c,e,owner,'entry','2026-12-07T08:00:00-07:00',gen_random_uuid(),true) RETURNING * INTO entry_row;
 IF (entry_row.employee_snapshot->'shift'->>'entry_grace_minutes')::integer<>5 THEN RAISE EXCEPTION 'La excepción del turno no llegó a la checada'; END IF;
 INSERT INTO public.attendance_events(company_id,employee_id,actor_id,action,occurred_at,operation_key,is_test) VALUES(c,e,owner,'exit','2026-12-08T03:01:00-07:00',gen_random_uuid(),true) RETURNING * INTO exit_row;
 IF exit_row.automatic_overtime_minutes<>541 OR exit_row.overtime_double_minutes<>540 OR exit_row.overtime_triple_minutes<>1 THEN RAISE EXCEPTION 'Caso base incorrecto'; END IF;
 RAISE NOTICE 'PASS: guardado completo del turno y 541 = 540 + 1';
END $$;
ROLLBACK;
