ALTER TABLE public.attendance_companies ADD COLUMN reset_at timestamptz;

CREATE OR REPLACE FUNCTION public.attendance_company_validate() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE server_role name:=(SELECT pg_get_userbyid(proowner) FROM pg_proc WHERE oid='attendance_private.test_stamp()'::regprocedure);
BEGIN
 IF TG_OP='INSERT' AND NEW.reset_at IS NOT NULL THEN RAISE EXCEPTION 'Cambio no autorizado' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE' AND NEW.reset_at IS DISTINCT FROM OLD.reset_at AND current_user<>server_role THEN RAISE EXCEPTION 'Cambio no autorizado' USING ERRCODE='42501'; END IF;
 IF NEW.reset_at IS NOT NULL THEN NEW.updated_at:=now(); RETURN NEW; END IF;
 IF coalesce(length(trim(NEW.name)),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(NEW.holder_name)),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(NEW.rfc)),0) NOT BETWEEN 12 AND 13 OR coalesce(length(trim(NEW.address)),0) NOT BETWEEN 1 AND 500 THEN
  RAISE EXCEPTION 'Completa Nombre o Razón Social, Nombre del titular, RFC y Dirección';
 END IF;
 NEW.name:=trim(NEW.name);
 NEW.holder_name:=trim(NEW.holder_name);
 NEW.rfc:=upper(trim(NEW.rfc));
 NEW.address:=trim(NEW.address);
 NEW.updated_at:=now();
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION attendance_private.directory() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$ SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT c.id,c.name,'owner'::text role,CASE WHEN c.reset_at IS NULL THEN 'active' ELSE 'reset' END status FROM attendance_companies c WHERE c.owner_id=auth.uid() UNION ALL SELECT c.id,c.name,m.role,m.status FROM attendance_members m JOIN attendance_companies c ON c.id=m.company_id WHERE m.user_id=auth.uid() AND m.status IN ('active','pending') AND c.reset_at IS NULL) x WHERE NOT coalesce((auth.jwt()->>'is_anonymous')::boolean,false) $$;

CREATE FUNCTION attendance_private.company_reset(_company uuid,_operation text,_payload jsonb,_key uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c public.attendance_companies; counts jsonb; token text; BEGIN
 IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) OR public.attendance_role(_company) IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Solo el Apoderado puede borrar la empresa' USING ERRCODE='42501'; END IF;
 IF _key IS NULL OR _payload IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
 SELECT * INTO c FROM public.attendance_companies WHERE id=_company AND owner_id=auth.uid() FOR UPDATE;
 IF c.id IS NULL THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF NOT c.test_mode THEN RAISE EXCEPTION 'Los datos reales están protegidos. No se pueden borrar.'; END IF;
 IF c.reset_at IS NOT NULL THEN RAISE EXCEPTION 'Esta empresa ya fue borrada. Regístrala de nuevo.'; END IF;
 IF EXISTS(SELECT 1 FROM public.attendance_events WHERE company_id=_company AND NOT is_test) OR EXISTS(SELECT 1 FROM public.attendance_presence_checks WHERE company_id=_company AND NOT is_test) OR EXISTS(SELECT 1 FROM public.attendance_time_bank WHERE company_id=_company AND NOT is_test) OR EXISTS(SELECT 1 FROM public.attendance_receipts WHERE company_id=_company AND NOT is_test) OR EXISTS(SELECT 1 FROM public.attendance_audit WHERE company_id=_company AND NOT is_test) THEN RAISE EXCEPTION 'Hay registros reales protegidos. El borrado global no está disponible.'; END IF;
 counts:=jsonb_build_object(
  'events',(SELECT count(*) FROM public.attendance_events WHERE company_id=_company),
  'presence',(SELECT count(*) FROM public.attendance_presence_checks WHERE company_id=_company),
  'time_bank',(SELECT count(*) FROM public.attendance_time_bank WHERE company_id=_company),
  'anomalies',(SELECT count(*) FROM public.attendance_anomalies WHERE company_id=_company),
  'employees',(SELECT count(*) FROM public.attendance_employees WHERE company_id=_company),
  'shifts',(SELECT count(*) FROM public.attendance_shifts WHERE company_id=_company),
  'calendar',(SELECT count(*) FROM public.attendance_calendar_days WHERE company_id=_company),
  'members',(SELECT count(*) FROM public.attendance_members WHERE company_id=_company));
 token:=md5(counts::text||c.test_epoch::text);
 IF _operation='preview_company_reset' THEN RETURN jsonb_build_object('token',token,'counts',counts); END IF;
 IF _operation<>'reset_company' THEN RAISE EXCEPTION 'Operación no disponible'; END IF;
 IF coalesce((_payload->>'confirmed')::boolean,false) IS NOT TRUE THEN RAISE EXCEPTION 'Confirma expresamente la operación'; END IF;
 IF _payload->>'token' IS DISTINCT FROM token THEN RAISE EXCEPTION 'Los datos cambiaron. Revisa las cantidades antes de borrar.'; END IF;
 INSERT INTO attendance_private.test_cleanup_scope(company_id,transaction_id,promote) VALUES(_company,txid_current(),false);
 INSERT INTO attendance_private.test_retired_keys SELECT actor_id,operation_key,company_id FROM public.attendance_receipts WHERE company_id=_company ON CONFLICT DO NOTHING;
 INSERT INTO attendance_private.test_retired_keys SELECT actor_id,operation_key,company_id FROM public.attendance_events WHERE company_id=_company ON CONFLICT DO NOTHING;
 DELETE FROM public.attendance_anomalies WHERE company_id=_company;
 DELETE FROM public.attendance_time_bank WHERE company_id=_company;
 DELETE FROM public.attendance_events WHERE company_id=_company;
 DELETE FROM public.attendance_presence_checks WHERE company_id=_company;
 DELETE FROM public.attendance_employee_sources WHERE company_id=_company;
 DELETE FROM public.attendance_employees WHERE company_id=_company;
 DELETE FROM public.attendance_shifts WHERE company_id=_company;
 DELETE FROM public.attendance_calendar_days WHERE company_id=_company;
 DELETE FROM public.attendance_import_templates WHERE company_id=_company;
 DELETE FROM public.attendance_lots WHERE company_id=_company;
 DELETE FROM public.attendance_members WHERE company_id=_company;
 DELETE FROM public.attendance_receipts WHERE company_id=_company;
 DELETE FROM public.attendance_audit WHERE company_id=_company;
 DELETE FROM attendance_private.test_cleanup_scope WHERE company_id=_company;
 UPDATE public.attendance_companies SET reset_at=clock_timestamp(),name='',holder_name=NULL,rfc=NULL,address=NULL,entry_grace_minutes=15,break_grace_minutes=15,return_grace_minutes=15,exit_grace_minutes=15,weekly_double_overtime_limit_minutes=540,overtime_double_factor=2,overtime_triple_factor=3,min_exit_after_entry_minutes=15,anomaly_gap_seconds=2.0,test_epoch=test_epoch+1,updated_at=clock_timestamp() WHERE id=_company;
 INSERT INTO public.attendance_test_history(company_id,actor_id,operation_key,operation,counts,request_hash) VALUES(_company,auth.uid(),_key,_operation,counts,md5(_payload::text));
 RETURN jsonb_build_object('ok',true,'counts',counts);
END $$;
REVOKE ALL ON FUNCTION attendance_private.company_reset(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION attendance_private.company_reregister(_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE me uuid:=auth.uid(); target uuid; BEGIN
 IF me IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 IF _payload IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(me::text,0));
 IF coalesce(length(trim(_payload->>'holder_name')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(_payload->>'rfc')),0) NOT BETWEEN 12 AND 13 OR coalesce(length(trim(_payload->>'address')),0) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Completa Nombre del titular, RFC y Dirección'; END IF;
 IF coalesce(length(trim(_payload->>'name')),0) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Escribe el nombre de tu empresa'; END IF;
 UPDATE public.attendance_companies SET name=trim(_payload->>'name'),holder_name=trim(_payload->>'holder_name'),rfc=upper(trim(_payload->>'rfc')),address=trim(_payload->>'address'),reset_at=NULL WHERE owner_id=me AND reset_at IS NOT NULL RETURNING id INTO target;
 IF target IS NULL THEN RAISE EXCEPTION 'Empresa no disponible' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('id',target);
END $$;
REVOKE ALL ON FUNCTION attendance_private.company_reregister(jsonb) FROM PUBLIC,anon,authenticated;

DO $$ DECLARE d text; a text:='IF _operation IN (''create_company'',''accept_invite'') THEN RETURN'; b text:='(''test_status'',''preview_test_cleanup'',''cleanup_tests'',''finalize_tests'')'; e text:='IF _operation=''preview_test_cleanup'' THEN RETURN'; BEGIN
 SELECT pg_get_functiondef('attendance_private.dispatch_without_policies(uuid,text,jsonb,uuid)'::regprocedure) INTO d;
 IF position(a in d)=0 OR position(b in d)=0 OR position(e in d)=0 THEN RAISE EXCEPTION 'El despachador de pruebas cambió; no se aplicó el borrado global'; END IF;
 d:=replace(d,a,'IF _operation=''create_company'' AND EXISTS(SELECT 1 FROM public.attendance_companies WHERE owner_id=auth.uid() AND reset_at IS NOT NULL) THEN RETURN attendance_private.company_reregister(_payload); END IF;'||chr(10)||' '||a);
 d:=replace(d,b,'(''test_status'',''preview_test_cleanup'',''cleanup_tests'',''finalize_tests'',''preview_company_reset'',''reset_company'')');
 d:=replace(d,e,'IF _operation IN (''preview_company_reset'',''reset_company'') THEN RETURN attendance_private.company_reset(_company,_operation,_payload,_key); END IF;'||chr(10)||' '||e);
 EXECUTE d;
END $$;

DO $$ DECLARE cid uuid:='02481e76-cf7f-40f4-bfdf-cdece0ac6c64'; owner uuid; stranger uuid:=gen_random_uuid(); pv jsonb; res jsonb; slots_before bigint; denied boolean; BEGIN
 SELECT owner_id INTO owner FROM public.attendance_companies WHERE id=cid AND test_mode AND reset_at IS NULL;
 IF owner IS NULL THEN RETURN; END IF;
 BEGIN
  SELECT count(*) INTO slots_before FROM public.attendance_slots WHERE company_id=cid;
  PERFORM set_config('request.jwt.claim.sub',stranger::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',stranger,'role','authenticated')::text,true);
  denied:=false; BEGIN PERFORM public.attendance_command(cid,'preview_company_reset','{}'::jsonb,gen_random_uuid()); EXCEPTION WHEN OTHERS THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'reset_test: cuenta ajena no rechazada'; END IF;
  PERFORM set_config('request.jwt.claim.sub',owner::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner,'role','authenticated')::text,true);
  pv:=public.attendance_command(cid,'preview_company_reset','{}'::jsonb,gen_random_uuid());
  denied:=false; BEGIN PERFORM public.attendance_command(cid,'reset_company',jsonb_build_object('token',pv->>'token'),gen_random_uuid()); EXCEPTION WHEN OTHERS THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'reset_test: borró sin confirmación'; END IF;
  res:=public.attendance_command(cid,'reset_company',jsonb_build_object('token',pv->>'token','confirmed',true),gen_random_uuid());
  IF res->>'ok' IS DISTINCT FROM 'true' OR EXISTS(SELECT 1 FROM public.attendance_events WHERE company_id=cid) OR EXISTS(SELECT 1 FROM public.attendance_employees WHERE company_id=cid) OR EXISTS(SELECT 1 FROM public.attendance_members WHERE company_id=cid) OR EXISTS(SELECT 1 FROM public.attendance_shifts WHERE company_id=cid) OR EXISTS(SELECT 1 FROM public.attendance_receipts WHERE company_id=cid) OR (SELECT count(*) FROM public.attendance_slots WHERE company_id=cid)<>slots_before OR (SELECT name FROM public.attendance_companies WHERE id=cid)<>'' THEN RAISE EXCEPTION 'reset_test: el borrado global quedó incompleto'; END IF;
  IF NOT (public.attendance_directory() @> jsonb_build_array(jsonb_build_object('id',cid,'status','reset'))) THEN RAISE EXCEPTION 'reset_test: la empresa borrada no pide registro'; END IF;
  res:=public.attendance_command('00000000-0000-0000-0000-000000000000','create_company',jsonb_build_object('name','Nueva Prueba SA','holder_name','Titular Prueba','rfc','XAXX010101000','address','Calle 1'),gen_random_uuid());
  IF (res->>'id')::uuid IS DISTINCT FROM cid OR NOT EXISTS(SELECT 1 FROM public.attendance_companies WHERE id=cid AND name='Nueva Prueba SA' AND reset_at IS NULL AND test_mode) OR (SELECT count(*) FROM public.attendance_slots WHERE company_id=cid)<>slots_before THEN RAISE EXCEPTION 'reset_test: el nuevo registro no recuperó la empresa'; END IF;
  RAISE EXCEPTION 'reset_test_ok';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'reset_test_ok' THEN RAISE; END IF; END;
END $$;