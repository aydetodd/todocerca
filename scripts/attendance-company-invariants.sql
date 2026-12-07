-- Company editing and metadata privacy checks; all test records are rolled back.
BEGIN;
DO $$
DECLARE owner_user uuid; rh_user uuid; company uuid; result jsonb; denied boolean; operation uuid:=gen_random_uuid(); payload jsonb:='{"name":"QA company edited","holder_name":"María Pérez","rfc":"AAA010101AA0","address":"Calle QA 2"}';
BEGIN
 SELECT p.user_id INTO owner_user FROM public.profiles p WHERE NOT EXISTS(SELECT 1 FROM attendance_companies c WHERE c.owner_id=p.user_id) LIMIT 1;
 SELECT p.user_id INTO rh_user FROM public.profiles p WHERE p.user_id<>owner_user LIMIT 1;
 IF owner_user IS NULL OR rh_user IS NULL THEN RAISE EXCEPTION 'Two registered accounts required'; END IF;
 PERFORM set_config('request.jwt.claim.sub',owner_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'is_anonymous',false)::text,true);
 result:=public.attendance_command(NULL,'create_company','{"name":"QA company initial","holder_name":"Titular inicial","rfc":"AAA010101AA0","address":"Calle QA 1"}',gen_random_uuid());company:=(result->>'id')::uuid;
 PERFORM public.attendance_command(company,'update_company',payload,operation);
 result:=public.attendance_snapshot(company);
 IF result->'company_data'<>payload OR result->>'name'<>'QA company edited' OR result->>'company_address'<>'Calle QA 2' THEN RAISE EXCEPTION 'Edited company, holder or address did not read back through snapshot'; END IF;
 PERFORM public.attendance_command(company,'update_company',payload,operation);
 IF (SELECT count(*) FROM attendance_receipts r WHERE r.company_id=company AND r.operation='update_company')<>1 THEN RAISE EXCEPTION 'Duplicate company update receipt'; END IF;
 denied:=false; BEGIN PERFORM public.attendance_command(company,'update_company','{"name":"QA invalid","holder_name":"María Pérez","rfc":"AAA010101AA0","address":""}',gen_random_uuid()); EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'Completa Nombre%' THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied OR (SELECT address FROM attendance_companies WHERE id=company)<>'Calle QA 2' THEN RAISE EXCEPTION 'Required address missing or failed edit changed data'; END IF;
 denied:=false; BEGIN PERFORM public.attendance_command(company,'update_company','{"name":"QA invalid","holder_name":"","rfc":"AAA010101AA0","address":"Calle QA 2"}',gen_random_uuid()); EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'Completa Nombre%' THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied OR (SELECT holder_name FROM attendance_companies WHERE id=company)<>'María Pérez' THEN RAISE EXCEPTION 'Required Account 00 holder missing or failed edit changed data'; END IF;
 INSERT INTO attendance_members(company_id,user_id,role,invited_by,status) VALUES(company,rh_user,'executive_terminal',owner_user,'active');
 PERFORM set_config('request.jwt.claim.sub',rh_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',rh_user,'is_anonymous',false)::text,true);
 result:=public.attendance_snapshot(company);
 IF result ? 'company_data' OR result->>'company_address'<>'Calle QA 2' THEN RAISE EXCEPTION 'RH company card presentation or metadata privacy failed'; END IF;
 denied:=false; BEGIN PERFORM public.attendance_command(company,'update_company',payload,gen_random_uuid()); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'RH changed company registration'; END IF;
 PERFORM set_config('request.jwt.claim.sub',owner_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'is_anonymous',false)::text,true);
 denied:=false; BEGIN DELETE FROM attendance_audit WHERE company_id=company; EXCEPTION WHEN OTHERS THEN IF SQLERRM='Attendance history is immutable' THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied THEN RAISE EXCEPTION 'Immutable history was not restored'; END IF;
END $$;
ROLLBACK;