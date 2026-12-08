-- Reversible checks: no fixture data or purchases are retained.
BEGIN;
DO $$
DECLARE owner_user uuid; guard_user uuid; company uuid; sh uuid; emp uuid; slot uuid; card text; payload jsonb; result jsonb; denied boolean; stamp timestamptz; i integer; free boolean; seconds bigint; extra integer; entry_context jsonb; scan_key uuid; marks integer; company_version text;
BEGIN
 SELECT user_id INTO owner_user FROM public.profiles WHERE NOT EXISTS(SELECT 1 FROM attendance_companies WHERE owner_id=profiles.user_id) LIMIT 1;
 SELECT user_id INTO guard_user FROM public.profiles WHERE user_id<>owner_user LIMIT 1;
 IF owner_user IS NULL OR guard_user IS NULL THEN RAISE EXCEPTION 'Registered users required'; END IF;
 PERFORM set_config('request.jwt.claim.sub',owner_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'is_anonymous',false)::text,true);
 result:=public.attendance_command(NULL,'create_company','{"name":"QA protocol reversible","holder_name":"QA","rfc":"AAA010101AA0","address":"QA"}',gen_random_uuid());company:=(result->>'id')::uuid;
 PERFORM public.attendance_credit_slots(company,owner_user,'cs_protocol_reversible_'||company::text,1,7500);
 INSERT INTO public.attendance_members(company_id,user_id,role,invited_by,status) VALUES(company,guard_user,'guard_terminal',owner_user,'active');
 payload:='{"name":"QA 24h","template_hours":24,"free_rest":true,"weekly_limit_hours":46,"start_time":"08:00","end_time":"08:00","break_start":"00:00","break_end":"06:00","automatic_break":false,"working_days":[1,2,3,4,5,6,0],"day_schedules":[]}'::jsonb;
 SELECT jsonb_agg(jsonb_build_object('day',d,'start_time','08:00','end_time','08:00','break_start','00:00','break_end','06:00','verification_times',jsonb_build_array('10:00','02:00'))) INTO result FROM generate_series(0,6) d;
 payload:=jsonb_set(payload,'{day_schedules}',result);
 result:=public.attendance_command(company,'save_shift',payload,gen_random_uuid());sh:=(result->>'id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=sh AND template_hours=24 AND free_rest AND weekly_limit_hours=46) THEN RAISE EXCEPTION 'Protocol not persisted'; END IF;
 SELECT id,card_number INTO slot,card FROM attendance_slots WHERE company_id=company ORDER BY position LIMIT 1;
 result:=public.attendance_command(company,'save_employee',jsonb_build_object('slot_id',slot,'name','QA','rfc','QAAA010101000','department','QA','position','QA','shift_id',sh),gen_random_uuid());emp:=(result->>'id')::uuid;
 PERFORM set_config('request.jwt.claim.sub',guard_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',guard_user,'is_anonymous',false)::text,true);
 denied:=false;BEGIN PERFORM public.attendance_command(company,'update_shift',payload||jsonb_build_object('id',sh),gen_random_uuid());EXCEPTION WHEN insufficient_privilege THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'Guard edited shift';END IF;
 denied:=false;BEGIN PERFORM public.attendance_command(company,'scan',jsonb_build_object('qr',card,'action','extra_exit'),gen_random_uuid());EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE '%Elige una acción%' THEN denied:=true;ELSE RAISE;END IF;END;IF NOT denied THEN RAISE EXCEPTION 'Manual overtime accepted';END IF;
 denied:=false;BEGIN PERFORM public.attendance_command(company,'scan',jsonb_build_object('qr',card,'action','rest_end'),gen_random_uuid());EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE '%entrada%' THEN denied:=true;ELSE RAISE;END IF;END;IF NOT denied THEN RAISE EXCEPTION 'Rest before entry accepted';END IF;
 -- Three 24h shifts with a 6h rest: 18+18+18 = 54 effective hours; last shift has 8 weekly extra hours.
 FOR i IN 0..2 LOOP
 stamp:='2026-11-30T08:00:00-07:00'::timestamptz+i*interval '1 day';
 INSERT INTO attendance_events(company_id,employee_id,actor_id,action,occurred_at,operation_key) VALUES(company,emp,guard_user,'entry',stamp,gen_random_uuid());
 INSERT INTO attendance_events(company_id,employee_id,actor_id,action,occurred_at,operation_key) VALUES(company,emp,guard_user,'rest_start',stamp+interval '16 hours',gen_random_uuid()),(company,emp,guard_user,'rest_end',stamp+interval '22 hours',gen_random_uuid());
 INSERT INTO attendance_events(company_id,employee_id,actor_id,action,occurred_at,operation_key) VALUES(company,emp,guard_user,'exit',stamp+interval '24 hours',gen_random_uuid()) RETURNING effective_seconds,automatic_overtime_minutes INTO seconds,extra;
 IF seconds IS DISTINCT FROM 64800::bigint OR extra IS DISTINCT FROM (CASE WHEN i=2 THEN 480 ELSE 0 END) THEN RAISE EXCEPTION 'Wrong effective/weekly hours: %, %',seconds,extra;END IF;
 END LOOP;
 SELECT employee_snapshot INTO entry_context FROM attendance_events WHERE employee_id=emp ORDER BY occurred_at LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub',owner_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'is_anonymous',false)::text,true);
 payload:=payload||jsonb_build_object('id',sh,'free_rest',false);
 PERFORM public.attendance_command(company,'update_shift',payload,gen_random_uuid());
 IF entry_context IS DISTINCT FROM (SELECT employee_snapshot FROM attendance_events WHERE employee_id=emp ORDER BY occurred_at LIMIT 1) THEN RAISE EXCEPTION 'Historical policy changed'; END IF;
 -- A new week without freedom: the same scanned six-hour rest is still effective work.
 stamp:='2026-12-07T08:00:00-07:00';
 INSERT INTO attendance_events(company_id,employee_id,actor_id,action,occurred_at,operation_key) VALUES(company,emp,guard_user,'entry',stamp,gen_random_uuid()),(company,emp,guard_user,'rest_start',stamp+interval '16 hours',gen_random_uuid()),(company,emp,guard_user,'rest_end',stamp+interval '22 hours',gen_random_uuid());
 INSERT INTO attendance_events(company_id,employee_id,actor_id,action,occurred_at,operation_key) VALUES(company,emp,guard_user,'exit',stamp+interval '24 hours',gen_random_uuid()) RETURNING effective_seconds INTO seconds;
 IF seconds IS DISTINCT FROM 86400::bigint THEN RAISE EXCEPTION 'Constrained rest was discounted';END IF;
 denied:=false;BEGIN UPDATE attendance_events SET effective_seconds=0 WHERE employee_id=emp;EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION 'Effective history mutable';END IF;
 IF has_table_privilege('authenticated','public.attendance_events','INSERT') OR has_function_privilege('authenticated','attendance_private.protocol_event()','EXECUTE') THEN RAISE EXCEPTION 'Client may forge metrics';END IF;
 denied:=false;BEGIN PERFORM attendance_private.protocol_validate(payload||jsonb_build_object('weekly_limit_hours',47));EXCEPTION WHEN OTHERS THEN denied:=true;END;IF NOT denied THEN RAISE EXCEPTION '46h cap bypassed';END IF;
 PERFORM set_config('request.jwt.claim.sub',guard_user::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',guard_user,'is_anonymous',false)::text,true);
 SELECT count(*) INTO marks FROM attendance_events WHERE employee_id=emp;
 SELECT ctid::text INTO company_version FROM attendance_companies WHERE id=company;
 PERFORM public.attendance_command(company,'scan',jsonb_build_object('qr',card,'action','entry'),gen_random_uuid());
 IF (SELECT ctid::text FROM attendance_companies WHERE id=company) IS NOT DISTINCT FROM company_version THEN RAISE EXCEPTION 'New scan did not wake company realtime';END IF;
 PERFORM pg_sleep(3.1);scan_key:=gen_random_uuid();
 result:=public.attendance_command(company,'scan',jsonb_build_object('qr',card,'action','rest_start'),scan_key);
 PERFORM public.attendance_command(company,'scan',jsonb_build_object('qr',card,'action','rest_start'),scan_key);
 IF result->>'action' IS DISTINCT FROM 'rest_start' THEN RAISE EXCEPTION 'Rest start scan failed';END IF;
 PERFORM pg_sleep(3.1);result:=public.attendance_command(company,'scan',jsonb_build_object('qr',card,'action','rest_end'),gen_random_uuid());
 IF result->>'action' IS DISTINCT FROM 'rest_end' THEN RAISE EXCEPTION 'Rest end scan failed';END IF;
 PERFORM pg_sleep(3.1);PERFORM public.attendance_command(company,'scan',jsonb_build_object('qr',card,'action','exit'),gen_random_uuid());
 IF (SELECT count(*) FROM attendance_events WHERE employee_id=emp)<>marks+4 THEN RAISE EXCEPTION 'Scan retry duplicated marks';END IF;
 IF public.attendance_snapshot(company) ? 'employees' THEN RAISE EXCEPTION 'Guard privacy changed';END IF;
 RAISE NOTICE 'PASS: persisted 24h; 6h free rest; 18h effective; 46h weekly cap; 8h weekly overtime; constrained rest 24h; guard permissions; manual extras rejected; immutable entry policy and exit metrics';
END $$;
ROLLBACK;