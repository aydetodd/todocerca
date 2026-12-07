-- Reversible presentation checks; no company, employee, event or audit data remains.
BEGIN;
DO $$
DECLARE owner_user uuid; guard_user uuid; company uuid; result jsonb; card text;
BEGIN
 SELECT p.user_id INTO owner_user FROM public.profiles p WHERE NOT EXISTS(SELECT 1 FROM public.attendance_companies c WHERE c.owner_id=p.user_id) LIMIT 1;
 SELECT p.user_id INTO guard_user FROM public.profiles p WHERE p.user_id<>owner_user LIMIT 1;
 IF owner_user IS NULL OR guard_user IS NULL THEN RAISE EXCEPTION 'Two registered accounts required'; END IF;
 PERFORM set_config('request.jwt.claim.sub',owner_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'is_anonymous',false)::text,true);
 result:=public.attendance_command(NULL,'create_company','{"name":"QA presentation","holder_name":"Titular QA","rfc":"AAA010101AA0","address":"Calle QA 1"}',gen_random_uuid());company:=(result->>'id')::uuid;
 result:=public.attendance_command(company,'save_employee','{"name":"Empleado QA","rfc":"QAAA010101000","position":"Operador","department":"Pruebas","shift_id":"","personal_number":""}',gen_random_uuid());
 SELECT s.card_number INTO card FROM public.attendance_slots s JOIN public.attendance_employees e ON e.slot_id=s.id WHERE e.company_id=company;
 INSERT INTO public.attendance_members(company_id,user_id,role,invited_by,status) VALUES(company,guard_user,'guard_terminal',owner_user,'active');
 PERFORM set_config('request.jwt.claim.sub',guard_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',guard_user,'is_anonymous',false)::text,true);
 result:=public.attendance_snapshot(company);
 IF result->>'name'<>'QA presentation' OR result ?| ARRAY['company_data','company_address','employees','slots','members','axes','lots'] THEN RAISE EXCEPTION 'Guard presentation leaks company metadata'; END IF;
 result:=public.attendance_command(company,'scan',jsonb_build_object('qr',card,'action','entry'),gen_random_uuid());
 IF result->>'name'<>'Empleado QA' OR result->>'action'<>'entry' THEN RAISE EXCEPTION 'Confirmed scan did not return the employee holder'; END IF;
END $$;
ROLLBACK;
