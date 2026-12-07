-- Reversible integration test. Does not retain companies, employees, marks or charges.
BEGIN;
DO $$
DECLARE owner_user uuid; rh_user uuid; guard_user uuid; company uuid; result jsonb; slot_id uuid; employee uuid; shift_id uuid; card text; personal_card text; balance_before numeric; denied boolean; operation uuid:=gen_random_uuid(); original jsonb; owner_qard text; owner_bucket text; axis_number text; second_axis text;
BEGIN
 SELECT p.user_id INTO owner_user FROM public.profiles p WHERE NOT EXISTS(SELECT 1 FROM public.qard_sub_qr q WHERE q.titular_user_id=p.user_id) AND NOT EXISTS(SELECT 1 FROM public.attendance_companies c WHERE c.owner_id=p.user_id) LIMIT 1;
 SELECT user_id INTO rh_user FROM public.profiles WHERE user_id<>owner_user LIMIT 1;
 SELECT user_id INTO guard_user FROM public.profiles WHERE user_id NOT IN(owner_user,rh_user) LIMIT 1;
 IF owner_user IS NULL OR rh_user IS NULL OR guard_user IS NULL THEN RAISE EXCEPTION 'Three registered accounts required'; END IF;
 PERFORM set_config('request.jwt.claim.sub',owner_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'is_anonymous',false)::text,true);
 SELECT saldo_mxn INTO balance_before FROM qard_wallets WHERE titular_user_id=owner_user;
 SELECT qard_number INTO owner_qard FROM profiles WHERE user_id=owner_user;
 SELECT pp||ee||mmm INTO owner_bucket FROM qard_bucket_for_user(owner_user);
 result:=public.attendance_command(NULL,'create_company','{"name":"QA reversible attendance","holder_name":"Titular QA","rfc":"AAA010101AA0","address":"Calle QA 1"}',gen_random_uuid()); company:=(result->>'id')::uuid;
 IF public.attendance_role(company)<>'owner' OR (SELECT count(*) FROM attendance_slots WHERE company_id=company)<>89 THEN RAISE EXCEPTION 'Registration did not create owner and 89 slots without KYC'; END IF;
 SELECT principal_number INTO axis_number FROM attendance_axes WHERE company_id=company AND ordinal=1;
 IF axis_number !~ '^[0-9]{14}00$' OR left(axis_number,7) IS DISTINCT FROM owner_bucket OR axis_number IS NOT DISTINCT FROM owner_qard THEN RAISE EXCEPTION 'Attendance axis must use a new municipal QaRd user number and suffix 00: %',axis_number; END IF;
 IF owner_qard IS DISTINCT FROM (SELECT qard_number FROM profiles WHERE user_id=owner_user) THEN RAISE EXCEPTION 'Personal QaRd number changed'; END IF;
 IF EXISTS(SELECT 1 FROM qard_sub_qr WHERE titular_user_id=owner_user) THEN RAISE EXCEPTION 'Registration created financial cards'; END IF;
 denied:=false; BEGIN PERFORM public.attendance_command(NULL,'create_company','{"name":"QA missing address","holder_name":"Titular QA","rfc":"AAA010101AA0"}',gen_random_uuid()); EXCEPTION WHEN OTHERS THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Required address bypassed'; END IF;
 result:=public.attendance_command(company,'generate_axes','{"employees":200}',operation);
 IF result->>'capacity'<>'267' OR result->>'cost'<>'0' THEN RAISE EXCEPTION '200 employees must allocate three free axes'; END IF;
 PERFORM public.attendance_command(company,'generate_axes','{"employees":200}',operation);
 IF (SELECT count(*) FROM attendance_axes WHERE company_id=company)<>3 OR (SELECT count(*) FROM attendance_slots WHERE company_id=company)<>267 THEN RAISE EXCEPTION 'Idempotent capacity failed'; END IF;
 SELECT principal_number INTO second_axis FROM attendance_axes WHERE company_id=company AND ordinal=2;
 IF second_axis=axis_number OR left(second_axis,7) IS DISTINCT FROM owner_bucket OR right(second_axis,2)<>'00' THEN RAISE EXCEPTION 'Each attendance axis needs its own municipal user number in the same geography'; END IF;
 denied:=false; BEGIN PERFORM public.attendance_command(company,'generate_axes','{"employees":89001}',gen_random_uuid()); EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE '%89,000%' THEN denied:=true; ELSE RAISE; END IF; END; IF NOT denied THEN RAISE EXCEPTION '1000 axes limit failed'; END IF;
 IF EXISTS(SELECT 1 FROM attendance_slots WHERE company_id=company AND (sub_index NOT BETWEEN 11 AND 99 OR daily_spending_limit<>0 OR deposit_transfer_limit<>0 OR card_type<>'attendance_only')) THEN RAISE EXCEPTION 'Reserved slots or financial limits violated'; END IF;
 INSERT INTO attendance_members(company_id,user_id,role,invited_by,status) VALUES(company,rh_user,'executive_terminal',owner_user,'active'),(company,guard_user,'guard_terminal',rh_user,'active');
 PERFORM set_config('request.jwt.claim.sub',rh_user::text,true); PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',rh_user,'is_anonymous',false)::text,true);
 result:=public.attendance_snapshot(company);
 IF result->'axes'<>'[]'::jsonb OR result::text ~ 'saldo_mxn|saldo_comercio|cvv|principal_number' THEN RAISE EXCEPTION 'RH privacy failed'; END IF;
 denied:=false; BEGIN PERFORM public.attendance_command(company,'invite','{"role":"executive_terminal","phone":"1234567890"}',gen_random_uuid()); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'RH invited RH'; END IF;
 result:=public.attendance_command(company,'save_shift','{"name":"QA shift","start_time":"08:00","end_time":"18:00","break_start":"13:00","break_end":"14:00","automatic_break":true,"working_days":[1,2,3,4,5]}',gen_random_uuid());shift_id:=(result->>'id')::uuid;
 IF (SELECT working_days FROM attendance_shifts WHERE id=shift_id)<>ARRAY[1,2,3,4,5] THEN RAISE EXCEPTION 'Working days failed'; END IF;
 operation:=gen_random_uuid();
 result:=public.attendance_command(company,'import_employees',jsonb_build_object('employees',jsonb_build_array(
  jsonb_build_object('name','QA import one','rfc','QAAA010101000','position','QA operator','department','QA plant','shift_id',shift_id,'personal_number',''),
  jsonb_build_object('name','QA import two','rfc','QABB020202000','position','QA supervisor','department','QA office','shift_id','','personal_number',''),
  jsonb_build_object('name','QA import linked','rfc','QACC030303000','position','QA linked','department','QA remote','shift_id','','personal_number','')
 )),operation);
 IF result->>'imported'<>'3' OR result->>'pending_activation'<>'0' OR result->>'linked'<>'0' OR result->>'cost'<>'0' THEN RAISE EXCEPTION 'Bulk import counts or cost failed: %',result; END IF;
 PERFORM public.attendance_command(company,'import_employees',jsonb_build_object('employees',jsonb_build_array(
  jsonb_build_object('name','QA import one','rfc','QAAA010101000','position','QA operator','department','QA plant','shift_id',shift_id,'personal_number',''),
  jsonb_build_object('name','QA import two','rfc','QABB020202000','position','QA supervisor','department','QA office','shift_id','','personal_number',''),
  jsonb_build_object('name','QA import linked','rfc','QACC030303000','position','QA linked','department','QA remote','shift_id','','personal_number','')
 )),operation);
 IF (SELECT count(*) FROM attendance_employees WHERE company_id=company AND rfc IN ('QAAA010101000','QABB020202000','QACC030303000'))<>3 THEN RAISE EXCEPTION 'Bulk import idempotency failed'; END IF;
 denied:=false; BEGIN PERFORM public.attendance_command(company,'import_employees',jsonb_build_object('employees',jsonb_build_array(jsonb_build_object('name','QA atomic valid','rfc','QADD040404000','position','QA','department','QA','shift_id','','personal_number',''),jsonb_build_object('name','QA atomic invalid','rfc','BAD','position','QA','department','QA','shift_id','','personal_number',''))),gen_random_uuid()); EXCEPTION WHEN OTHERS THEN denied:=true; END;
 IF NOT denied OR EXISTS(SELECT 1 FROM attendance_employees WHERE company_id=company AND name='QA atomic valid') THEN RAISE EXCEPTION 'Bulk import was not atomic'; END IF;
 denied:=false; BEGIN PERFORM public.attendance_command(company,'import_employees',jsonb_build_object('employees',jsonb_build_array(jsonb_build_object('name','QA duplicate','rfc','QAAA010101000','position','QA','department','QA','shift_id','','personal_number',''))),gen_random_uuid()); EXCEPTION WHEN OTHERS THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Duplicate active RFC accepted'; END IF;
 SELECT id INTO employee FROM attendance_employees WHERE company_id=company AND rfc='QACC030303000';
 PERFORM public.attendance_command(company,'deactivate_employee',jsonb_build_object('id',employee),gen_random_uuid());
 result:=public.attendance_command(company,'save_employee',jsonb_build_object('name','QA direct linked','rfc','QACC030303000','position','QA linked','department','QA remote','shift_id','','personal_number',''),gen_random_uuid());
 IF result->>'status'<>'active' OR result->>'cost'<>'0' THEN RAISE EXCEPTION 'Direct automatic free badge failed'; END IF;
 SELECT id INTO slot_id FROM attendance_slots s WHERE company_id=company AND NOT EXISTS(SELECT 1 FROM attendance_employees e WHERE e.slot_id=s.id AND e.status IN ('active','pending_activation')) ORDER BY position LIMIT 1;
 result:=public.attendance_command(company,'save_employee',jsonb_build_object('slot_id',slot_id,'name','QA worker','rfc','QAEE050505000','position','QA operator','department','QA plant','shift_id',shift_id),gen_random_uuid());employee:=(result->>'id')::uuid;
 IF result->>'cost'<>'0' OR result->>'status'<>'active' THEN RAISE EXCEPTION 'Badge must be active for zero pesos'; END IF;
 IF balance_before IS DISTINCT FROM (SELECT saldo_mxn FROM qard_wallets WHERE titular_user_id=owner_user) THEN RAISE EXCEPTION 'Balance changed'; END IF;
 PERFORM public.attendance_command(company,'deactivate_employee',jsonb_build_object('id',employee),gen_random_uuid());
 result:=public.attendance_command(company,'save_employee',jsonb_build_object('slot_id',slot_id,'name','QA recycled','rfc','QAEE050505000','position','QA operator','department','QA plant','shift_id',shift_id),gen_random_uuid());employee:=(result->>'id')::uuid;
 IF result->>'cost'<>'0' OR result->>'status'<>'active' THEN RAISE EXCEPTION 'Free recycling failed'; END IF;
 SELECT card_number INTO card FROM attendance_slots WHERE id=slot_id;
 result:=public.attendance_command(company,'save_lot','{"name":"QA lot"}',gen_random_uuid());
 denied:=false; BEGIN PERFORM public.attendance_command(company,'scan',jsonb_build_object('qr',card,'action','entry'),gen_random_uuid()); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Management accessed scanner'; END IF;
 PERFORM set_config('request.jwt.claim.sub',guard_user::text,true); PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',guard_user,'is_anonymous',false)::text,true);
 result:=public.attendance_snapshot(company); IF result ?| ARRAY['employees','slots','members','axes','lots','company_data','company_address'] OR result->>'name'<>'QA reversible attendance' THEN RAISE EXCEPTION 'Guard sees management or lacks company name'; END IF;
 denied:=false; BEGIN PERFORM public.attendance_command(company,'invite','{"role":"guard_terminal","phone":"1234567890"}',gen_random_uuid()); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Guard invited another guard'; END IF;
 denied:=false; BEGIN PERFORM public.attendance_command(company,'import_employees',jsonb_build_object('employees',jsonb_build_array(jsonb_build_object('name','QA denied','rfc','QAFF060606000','position','QA','department','QA','shift_id','','personal_number',''))),gen_random_uuid()); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Guard imported employees'; END IF;
 operation:=gen_random_uuid();result:=public.attendance_command(company,'scan',jsonb_build_object('qr',card,'action','entry'),operation);
 PERFORM public.attendance_command(company,'scan',jsonb_build_object('qr',card,'action','entry'),operation);
 IF (SELECT count(*) FROM attendance_events WHERE employee_id=employee)<>1 THEN RAISE EXCEPTION 'Duplicate scan'; END IF;
 SELECT employee_snapshot INTO original FROM attendance_events WHERE employee_id=employee;
 denied:=false; BEGIN UPDATE attendance_events SET action='exit' WHERE employee_id=employee; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE '%immutable%' THEN denied:=true; ELSE RAISE; END IF; END; IF NOT denied THEN RAISE EXCEPTION 'Mutable history'; END IF;
 PERFORM set_config('request.jwt.claim.sub',rh_user::text,true); PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',rh_user,'is_anonymous',false)::text,true);
 PERFORM public.attendance_command(company,'update_employee',jsonb_build_object('id',employee,'name','QA renamed','rfc','QAEE050505000','position','QA manager','department','QA office','shift_id',''),gen_random_uuid());
 IF (SELECT rfc FROM attendance_employees WHERE id=employee)<>'QAEE050505000' THEN RAISE EXCEPTION 'RFC edit failed'; END IF;
 IF original IS DISTINCT FROM (SELECT employee_snapshot FROM attendance_events WHERE employee_id=employee) THEN RAISE EXCEPTION 'Historical context changed'; END IF;
 PERFORM set_config('request.jwt.claim.sub',owner_user::text,true); PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'is_anonymous',false)::text,true);
 PERFORM public.attendance_command(company,'revoke',jsonb_build_object('id',(SELECT id FROM attendance_members WHERE company_id=company AND user_id=rh_user),'reason','QA reversible'),gen_random_uuid());
 PERFORM set_config('request.jwt.claim.sub',guard_user::text,true); PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',guard_user,'is_anonymous',false)::text,true);
 denied:=false; BEGIN PERFORM public.attendance_snapshot(company); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Cascade revocation failed'; END IF;
 IF EXISTS(SELECT 1 FROM attendance_members WHERE company_id=company AND status<>'revoked') THEN RAISE EXCEPTION 'Descendants retained access'; END IF;
 IF has_table_privilege('authenticated','public.attendance_slots','SELECT') OR has_table_privilege('authenticated','public.attendance_employees','INSERT') THEN RAISE EXCEPTION 'Direct write/card-number grants'; END IF;
END $$;
ROLLBACK;
