ALTER TABLE public.attendance_companies ADD COLUMN test_mode boolean NOT NULL DEFAULT true, ADD COLUMN test_epoch integer NOT NULL DEFAULT 0, ADD COLUMN production_confirmed_at timestamptz, ADD COLUMN production_confirmed_by uuid;
ALTER TABLE public.attendance_events ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.attendance_employees ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.attendance_presence_checks ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.attendance_time_bank ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.attendance_shifts ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.attendance_calendar_days ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.attendance_receipts ADD COLUMN is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.attendance_audit ADD COLUMN is_test boolean NOT NULL DEFAULT false;
CREATE TABLE attendance_private.test_cleanup_scope(company_id uuid PRIMARY KEY, transaction_id bigint NOT NULL, promote boolean NOT NULL DEFAULT false);
REVOKE ALL ON attendance_private.test_cleanup_scope FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE attendance_private.test_retired_keys(actor_id uuid NOT NULL,operation_key uuid NOT NULL,company_id uuid NOT NULL,PRIMARY KEY(actor_id,operation_key));
REVOKE ALL ON attendance_private.test_retired_keys FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.attendance_test_history(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid NOT NULL REFERENCES public.attendance_companies(id),actor_id uuid NOT NULL, operation_key uuid NOT NULL UNIQUE,operation text NOT NULL,counts jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.attendance_test_history TO service_role;
REVOKE ALL ON public.attendance_test_history FROM anon,authenticated;
ALTER TABLE public.attendance_test_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY test_history_service ON public.attendance_test_history TO service_role USING(true) WITH CHECK(true);
CREATE TRIGGER test_history_immutable BEFORE UPDATE OR DELETE ON public.attendance_test_history FOR EACH ROW EXECUTE FUNCTION public.attendance_immutable();
CREATE FUNCTION attendance_private.test_stamp() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE mode boolean; BEGIN
 SELECT test_mode INTO mode FROM public.attendance_companies WHERE id=NEW.company_id FOR UPDATE;
 NEW.is_test:=coalesce(mode,false);
 IF TG_TABLE_NAME='attendance_time_bank' THEN SELECT is_test INTO NEW.is_test FROM public.attendance_events WHERE id=NEW.entry_id AND company_id=NEW.company_id; END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION attendance_private.test_stamp() FROM PUBLIC,anon,authenticated;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['attendance_events','attendance_employees','attendance_presence_checks','attendance_time_bank','attendance_shifts','attendance_calendar_days','attendance_receipts','attendance_audit'] LOOP EXECUTE format('CREATE TRIGGER aaa_test_stamp BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION attendance_private.test_stamp()',t); END LOOP; END $$;
CREATE OR REPLACE FUNCTION public.attendance_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_TABLE_NAME IN ('attendance_events','attendance_presence_checks','attendance_time_bank','attendance_receipts','attendance_audit') AND OLD.is_test AND current_user=(SELECT pg_get_userbyid(proowner) FROM pg_proc WHERE oid='attendance_private.test_stamp()'::regprocedure) AND EXISTS(SELECT 1 FROM attendance_private.test_cleanup_scope s JOIN public.attendance_companies c ON c.id=s.company_id WHERE s.company_id=OLD.company_id AND s.transaction_id=txid_current() AND c.test_mode AND c.owner_id=auth.uid() AND public.attendance_role(c.id)='owner' AND ((TG_OP='DELETE' AND NOT s.promote) OR (TG_OP='UPDATE' AND s.promote AND to_jsonb(NEW)-'is_test'=to_jsonb(OLD)-'is_test' AND NOT NEW.is_test))) THEN
  IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
 END IF;
 RAISE EXCEPTION 'Attendance history is immutable'; END $$;
CREATE FUNCTION attendance_private.test_company_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NOT OLD.test_mode AND (NEW.test_mode OR NEW.production_confirmed_at IS DISTINCT FROM OLD.production_confirmed_at OR NEW.production_confirmed_by IS DISTINCT FROM OLD.production_confirmed_by) THEN RAISE EXCEPTION 'Los datos reales no pueden volver a pruebas'; END IF;
 IF (NEW.test_mode IS DISTINCT FROM OLD.test_mode OR NEW.test_epoch IS DISTINCT FROM OLD.test_epoch) AND current_user<>(SELECT pg_get_userbyid(proowner) FROM pg_proc WHERE oid='attendance_private.test_stamp()'::regprocedure) THEN RAISE EXCEPTION 'Cambio de modo no autorizado' USING ERRCODE='42501'; END IF; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION attendance_private.test_company_guard() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER test_company_guard BEFORE UPDATE ON public.attendance_companies FOR EACH ROW EXECUTE FUNCTION attendance_private.test_company_guard();
CREATE FUNCTION attendance_private.test_plan(_company uuid,_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE kind text:=_payload->>'kind'; ids uuid[]; events uuid[]; employees uuid[]; checks uuid[]; shifts uuid[]; days date[]; result jsonb; BEGIN
 IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) OR public.attendance_role(_company) IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Solo el Apoderado puede administrar pruebas' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.attendance_companies WHERE id=_company AND test_mode FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Los datos reales están protegidos'; END IF;
 IF kind IS NULL OR kind NOT IN ('events','employees','presence','configuration','all') THEN RAISE EXCEPTION 'Elige qué quieres borrar'; END IF;
 IF jsonb_typeof(coalesce(_payload->'employee_ids','[]'))<>'array' OR jsonb_typeof(coalesce(_payload->'shift_ids','[]'))<>'array' OR jsonb_typeof(coalesce(_payload->'days','[]'))<>'array' THEN RAISE EXCEPTION 'Selección inválida'; END IF;
 SELECT coalesce(array_agg(value::uuid),'{}') INTO ids FROM jsonb_array_elements_text(coalesce(_payload->'employee_ids','[]'));
 SELECT coalesce(array_agg(id),'{}') INTO employees FROM public.attendance_employees WHERE company_id=_company AND is_test AND (kind='all' OR (kind='employees' AND id=ANY(ids)));
 IF kind='employees' AND cardinality(employees)<>cardinality(ids) THEN RAISE EXCEPTION 'Selecciona solo empleados de prueba de esta empresa'; END IF;
 IF EXISTS(SELECT 1 FROM public.attendance_events WHERE employee_id=ANY(employees) AND NOT is_test) OR EXISTS(SELECT 1 FROM public.attendance_presence_checks WHERE employee_id=ANY(employees) AND NOT is_test) OR EXISTS(SELECT 1 FROM public.attendance_time_bank WHERE employee_id=ANY(employees) AND NOT is_test) THEN RAISE EXCEPTION 'Un empleado seleccionado tiene registros reales y no se puede borrar'; END IF;
 SELECT coalesce(array_agg(id),'{}') INTO events FROM public.attendance_events WHERE company_id=_company AND is_test AND (kind IN ('all','events') OR employee_id=ANY(employees));
 SELECT coalesce(array_agg(id),'{}') INTO checks FROM public.attendance_presence_checks WHERE company_id=_company AND is_test AND (kind IN ('all','presence') OR employee_id=ANY(employees));
 IF EXISTS(SELECT 1 FROM public.attendance_time_bank WHERE (entry_id=ANY(events) OR event_id=ANY(events)) AND NOT is_test) OR EXISTS(SELECT 1 FROM public.attendance_events WHERE bank_entry_id=ANY(events) AND NOT is_test) THEN RAISE EXCEPTION 'Las pruebas tienen referencias de datos reales y no se pueden borrar'; END IF;
 SELECT coalesce(array_agg(value::uuid),'{}') INTO ids FROM jsonb_array_elements_text(coalesce(_payload->'shift_ids','[]'));
 SELECT coalesce(array_agg(id),'{}') INTO shifts FROM public.attendance_shifts WHERE company_id=_company AND is_test AND (kind='all' OR (kind='configuration' AND id=ANY(ids))) AND NOT EXISTS(SELECT 1 FROM public.attendance_employees e WHERE e.shift_id=attendance_shifts.id AND NOT e.id=ANY(employees)) AND NOT EXISTS(SELECT 1 FROM public.attendance_events e WHERE (e.employee_snapshot->'shift'->>'id')=attendance_shifts.id::text AND NOT e.id=ANY(events)) AND NOT EXISTS(SELECT 1 FROM public.attendance_presence_checks e WHERE e.shift_id=attendance_shifts.id AND NOT e.id=ANY(checks));
 IF kind='configuration' AND cardinality(shifts)<>cardinality(ids) THEN RAISE EXCEPTION 'El turno tiene empleados o registros que se conservarán'; END IF;
 SELECT coalesce(array_agg(day),'{}') INTO days FROM public.attendance_calendar_days WHERE company_id=_company AND is_test AND (kind='all' OR (kind='configuration' AND day::text IN (SELECT value FROM jsonb_array_elements_text(coalesce(_payload->'days','[]')))));
 result:=jsonb_build_object('event_ids',events,'employee_ids',employees,'presence_ids',checks,'shift_ids',shifts,'days',days,'counts',jsonb_build_object('events',cardinality(events),'employees',cardinality(employees),'presence',cardinality(checks),'shifts',cardinality(shifts),'calendar',cardinality(days),'time_bank',(SELECT count(*) FROM public.attendance_time_bank WHERE company_id=_company AND is_test AND (entry_id=ANY(events) OR event_id=ANY(events) OR employee_id=ANY(employees)))));
 RETURN result||jsonb_build_object('token',md5(result::text||(SELECT test_epoch::text FROM public.attendance_companies WHERE id=_company)));
END $$;
REVOKE ALL ON FUNCTION attendance_private.test_plan(uuid,jsonb) FROM PUBLIC,anon,authenticated;
ALTER FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) RENAME TO dispatch_without_tests;
CREATE FUNCTION attendance_private.dispatch(_company uuid,_operation text,_payload jsonb,_key uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.attendance_companies; plan jsonb; old public.attendance_test_history; result jsonb; ids uuid[]; emp_ids uuid[]; check_ids uuid[]; shift_ids uuid[]; selected_days date[]; BEGIN
 IF _operation='create_company' THEN RETURN attendance_private.dispatch_without_tests(_company,_operation,_payload,_key); END IF;
 IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM public.attendance_companies WHERE id=_company FOR UPDATE;
 IF c.id IS NULL OR public.attendance_role(_company) IS NULL THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM attendance_private.test_retired_keys WHERE actor_id=auth.uid() AND operation_key=_key) THEN RAISE EXCEPTION 'Esta prueba fue borrada. Vuelve a escanear.'; END IF;
 IF _operation IN ('scan','verify_presence') AND coalesce((_payload->>'_test_epoch')::integer,0)<>c.test_epoch THEN RAISE EXCEPTION 'Las pruebas cambiaron. Actualiza la terminal antes de escanear.'; END IF;
 IF _operation NOT IN ('test_status','preview_test_cleanup','cleanup_tests','finalize_tests') THEN RETURN attendance_private.dispatch_without_tests(_company,_operation,_payload-'_test_epoch',_key); END IF;
 IF public.attendance_role(_company)<>'owner' THEN RAISE EXCEPTION 'Solo el Apoderado puede administrar pruebas' USING ERRCODE='42501'; END IF;
 IF _key IS NULL OR _payload IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
 SELECT * INTO old FROM public.attendance_test_history WHERE operation_key=_key;
 IF FOUND THEN IF old.company_id<>_company OR old.actor_id<>auth.uid() OR old.operation<>_operation THEN RAISE EXCEPTION 'Confirmación utilizada en otra operación'; END IF; RETURN jsonb_build_object('ok',true,'counts',old.counts); END IF;
 IF _operation='test_status' THEN RETURN jsonb_build_object('test_mode',c.test_mode,'test_epoch',c.test_epoch,'employees',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name)),'[]') FROM public.attendance_employees WHERE company_id=_company AND is_test),'shifts',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name)),'[]') FROM public.attendance_shifts WHERE company_id=_company AND is_test),'days',(SELECT coalesce(jsonb_agg(day),'[]') FROM public.attendance_calendar_days WHERE company_id=_company AND is_test),'events',(SELECT count(*) FROM public.attendance_events WHERE company_id=_company AND is_test),'presence',(SELECT count(*) FROM public.attendance_presence_checks WHERE company_id=_company AND is_test)); END IF;
 IF NOT c.test_mode THEN RAISE EXCEPTION 'Los datos reales están protegidos. No se pueden borrar.'; END IF;
 IF _operation='preview_test_cleanup' THEN RETURN attendance_private.test_plan(_company,_payload)-'event_ids'-'employee_ids'-'presence_ids'-'shift_ids'-'days'; END IF;
 IF coalesce((_payload->>'confirmed')::boolean,false) IS NOT TRUE THEN RAISE EXCEPTION 'Confirma expresamente la operación'; END IF;
 IF _operation='finalize_tests' THEN
  IF coalesce((_payload->>'epoch')::integer,-1)<>c.test_epoch THEN RAISE EXCEPTION 'Los datos cambiaron. Revisa nuevamente.'; END IF;
  IF coalesce((_payload->>'retain_marks')::boolean,false) IS NOT TRUE AND (EXISTS(SELECT 1 FROM public.attendance_events WHERE company_id=_company AND is_test) OR EXISTS(SELECT 1 FROM public.attendance_presence_checks WHERE company_id=_company AND is_test)) THEN RAISE EXCEPTION 'Borra las checadas de prueba o confirma que serán definitivas'; END IF;
  INSERT INTO attendance_private.test_cleanup_scope VALUES(_company,txid_current(),true);
  UPDATE public.attendance_events SET is_test=false WHERE company_id=_company AND is_test;
  UPDATE public.attendance_presence_checks SET is_test=false WHERE company_id=_company AND is_test;
  UPDATE public.attendance_time_bank SET is_test=false WHERE company_id=_company AND is_test;
  UPDATE public.attendance_receipts SET is_test=false WHERE company_id=_company AND is_test;
  UPDATE public.attendance_audit SET is_test=false WHERE company_id=_company AND is_test;
  UPDATE public.attendance_employees SET is_test=false WHERE company_id=_company AND is_test;
  UPDATE public.attendance_shifts SET is_test=false WHERE company_id=_company AND is_test;
  UPDATE public.attendance_calendar_days SET is_test=false WHERE company_id=_company AND is_test;
  DELETE FROM attendance_private.test_cleanup_scope WHERE company_id=_company;
  UPDATE public.attendance_companies SET test_mode=false,test_epoch=test_epoch+1,production_confirmed_at=clock_timestamp(),production_confirmed_by=auth.uid(),updated_at=clock_timestamp() WHERE id=_company;
  result:=jsonb_build_object('finalized',true);
 ELSE
  plan:=attendance_private.test_plan(_company,_payload);
  IF _payload->>'token' IS DISTINCT FROM plan->>'token' THEN RAISE EXCEPTION 'Los datos cambiaron. Revisa las cantidades antes de borrar.'; END IF;
  SELECT coalesce(array_agg(value::uuid),'{}') INTO ids FROM jsonb_array_elements_text(plan->'event_ids');
  SELECT coalesce(array_agg(value::uuid),'{}') INTO emp_ids FROM jsonb_array_elements_text(plan->'employee_ids');
  SELECT coalesce(array_agg(value::uuid),'{}') INTO check_ids FROM jsonb_array_elements_text(plan->'presence_ids');
  SELECT coalesce(array_agg(value::uuid),'{}') INTO shift_ids FROM jsonb_array_elements_text(plan->'shift_ids');
  SELECT coalesce(array_agg(value::date),'{}') INTO selected_days FROM jsonb_array_elements_text(plan->'days');
  INSERT INTO attendance_private.test_cleanup_scope VALUES(_company,txid_current(),false);
  INSERT INTO attendance_private.test_retired_keys SELECT actor_id,operation_key,company_id FROM public.attendance_receipts WHERE company_id=_company AND is_test ON CONFLICT DO NOTHING;
  INSERT INTO attendance_private.test_retired_keys SELECT actor_id,operation_key,company_id FROM public.attendance_events WHERE company_id=_company AND id=ANY(ids) ON CONFLICT DO NOTHING;
  DELETE FROM public.attendance_time_bank WHERE company_id=_company AND is_test AND (entry_id=ANY(ids) OR event_id=ANY(ids) OR employee_id=ANY(emp_ids));
  DELETE FROM public.attendance_events WHERE company_id=_company AND is_test AND id=ANY(ids);
  DELETE FROM public.attendance_presence_checks WHERE company_id=_company AND is_test AND id=ANY(check_ids);
  DELETE FROM public.attendance_employees WHERE company_id=_company AND is_test AND id=ANY(emp_ids);
  DELETE FROM public.attendance_shifts WHERE company_id=_company AND is_test AND id=ANY(shift_ids);
  DELETE FROM public.attendance_calendar_days WHERE company_id=_company AND is_test AND day=ANY(selected_days);
  DELETE FROM public.attendance_receipts WHERE company_id=_company AND is_test;
  DELETE FROM public.attendance_audit WHERE company_id=_company AND is_test;
  DELETE FROM attendance_private.test_cleanup_scope WHERE company_id=_company;
  UPDATE public.attendance_companies SET test_epoch=test_epoch+1,updated_at=clock_timestamp() WHERE id=_company;
  result:=plan->'counts';
 END IF;
 INSERT INTO public.attendance_test_history(company_id,actor_id,operation_key,operation,counts) VALUES(_company,auth.uid(),_key,_operation,result);
 RETURN jsonb_build_object('ok',true,'counts',result);
END $$;
REVOKE ALL ON FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) TO authenticated,service_role;
REVOKE ALL ON FUNCTION attendance_private.dispatch_without_tests(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
ALTER FUNCTION attendance_private.snapshot_full(uuid,date) RENAME TO snapshot_without_tests;
CREATE FUNCTION attendance_private.snapshot_full(_company uuid,_day date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE res jsonb; BEGIN res:=attendance_private.snapshot_without_tests(_company,_day); RETURN res|| (SELECT jsonb_build_object('test_mode',test_mode,'test_epoch',test_epoch,'production_confirmed_at',production_confirmed_at) FROM public.attendance_companies WHERE id=_company); END $$;
REVOKE ALL ON FUNCTION attendance_private.snapshot_full(uuid,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION attendance_private.snapshot_full(uuid,date) TO authenticated,service_role;
REVOKE ALL ON FUNCTION attendance_private.snapshot_without_tests(uuid,date) FROM PUBLIC,anon,authenticated;