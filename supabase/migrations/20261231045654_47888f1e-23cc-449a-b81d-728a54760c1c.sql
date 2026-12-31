DO $test$ DECLARE uid uuid:=gen_random_uuid(); supervisor uuid:=gen_random_uuid(); company uuid; parent uuid; invitation jsonb; reader uuid; member uuid; session text:=encode(extensions.gen_random_bytes(32),'hex'); pwd text:='scrypt:'||encode(extensions.gen_random_bytes(16),'hex')||':'||encode(extensions.gen_random_bytes(64),'hex'); old_claims text:=current_setting('request.jwt.claims',true); completed boolean:=false; attempt_key text:='test-'||gen_random_uuid()::text; i integer; BEGIN
 BEGIN
 INSERT INTO public.attendance_companies(owner_id,name,holder_name,rfc,address) VALUES(uid,'Prueba reversible de cadena','Prueba técnica','AUD010101AA0','Prueba reversible') RETURNING id INTO company;
 INSERT INTO public.attendance_members(company_id,user_id,role,invited_by,status) VALUES(company,supervisor,'supervisor',uid,'active') RETURNING id INTO parent;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',supervisor,'role','authenticated','is_anonymous',false)::text,true);
 invitation:=public.attendance_reader_manage(company,'create',jsonb_build_object('label','Lector de supervisor'));
 reader:=(invitation->>'id')::uuid; member:=(invitation->>'member_id')::uuid;
 UPDATE public.attendance_reader_access SET invitation_expires_at=now()-interval '1 minute' WHERE id=reader;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 BEGIN PERFORM public.attendance_reader_auth('activate',reader,encode(extensions.digest(invitation->>'code','sha256'),'hex'),pwd,session); RAISE EXCEPTION 'Fallo: invitación vencida admitida'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 UPDATE public.attendance_reader_access SET invitation_expires_at=now()+interval '7 days' WHERE id=reader;
 PERFORM public.attendance_reader_auth('activate',reader,encode(extensions.digest(invitation->>'code','sha256'),'hex'),pwd,session);
 ASSERT public.attendance_reader_call(session,'bootstrap')->>'company'=company::text,'Terminal de supervisor no abre';
 UPDATE public.attendance_members SET enabled=false WHERE id=parent;
 BEGIN PERFORM public.attendance_reader_call(session,'bootstrap'); RAISE EXCEPTION 'Fallo: cadena apagada no bloquea'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 FOR i IN 1..5 LOOP ASSERT public.attendance_reader_take_attempt(attempt_key,5,900),'Se bloqueó antes del quinto intento'; END LOOP;
 ASSERT NOT public.attendance_reader_take_attempt(attempt_key,5,900),'Se admitió el sexto intento';
 RAISE SQLSTATE 'Z0001' USING MESSAGE='Pruebas de cadena y vencimiento completadas; revertir datos';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN completed:=true;
 END;
 IF NOT completed THEN RAISE EXCEPTION 'La prueba no terminó'; END IF;
 PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true);
 END $test$;