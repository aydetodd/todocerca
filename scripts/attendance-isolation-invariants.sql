-- Trigger-level isolation tests, fully rolled back.
BEGIN;
DO $$
DECLARE owner_user uuid; company uuid; employee uuid; slot_id uuid; result jsonb; denied boolean;
BEGIN
 SELECT p.user_id INTO owner_user FROM public.profiles p WHERE NOT EXISTS(SELECT 1 FROM attendance_companies c WHERE c.owner_id=p.user_id) LIMIT 1;
 IF owner_user IS NULL THEN RAISE EXCEPTION 'Registered account required'; END IF;
 PERFORM set_config('request.jwt.claim.sub',owner_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'is_anonymous',false)::text,true);
 result:=public.attendance_command(NULL,'create_company','{"name":"QA trigger isolation","holder_name":"Titular QA","rfc":"AAA010101AA0","address":"Calle QA 1"}',gen_random_uuid());company:=(result->>'id')::uuid;
 result:=public.attendance_command(company,'save_employee','{"name":"QA employee","rfc":"QAAA010101000","position":"QA","department":"Planta","shift_id":"","personal_number":""}',gen_random_uuid());employee:=(result->>'id')::uuid;
 IF result->>'cost'<>'0' OR result->>'status'<>'active' THEN RAISE EXCEPTION 'Active free badge failed'; END IF;
 SELECT e.slot_id INTO slot_id FROM attendance_employees e WHERE e.id=employee;
 denied:=false; BEGIN UPDATE attendance_slots SET sub_index=10 WHERE id=slot_id; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'Attendance cards cannot%' THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied THEN RAISE EXCEPTION 'Reserved suffix 10 accepted'; END IF;
 denied:=false; BEGIN UPDATE attendance_slots SET daily_spending_limit=1 WHERE id=slot_id; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'Attendance cards cannot%' THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied THEN RAISE EXCEPTION 'Financial limit accepted'; END IF;
 denied:=false; BEGIN UPDATE attendance_employees SET personal_card_id=gen_random_uuid(),slot_id=NULL WHERE id=employee; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'Employee requires an isolated%' THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied THEN RAISE EXCEPTION 'Financial card reference accepted'; END IF;
 denied:=false; BEGIN UPDATE attendance_employees SET company_id=gen_random_uuid() WHERE id=employee; EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'Employee requires an isolated%' THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied THEN RAISE EXCEPTION 'Cross-company badge accepted'; END IF;
 IF EXISTS(SELECT 1 FROM attendance_employees e WHERE e.company_id=company AND (e.personal_card_id IS NOT NULL OR e.slot_id IS NULL)) THEN RAISE EXCEPTION 'Employee lost isolation'; END IF;
END $$;
ROLLBACK;