ALTER TABLE public.attendance_companies
  ADD COLUMN entry_grace_minutes smallint NOT NULL DEFAULT 15,
  ADD COLUMN break_grace_minutes smallint NOT NULL DEFAULT 15,
  ADD COLUMN return_grace_minutes smallint NOT NULL DEFAULT 15,
  ADD COLUMN exit_grace_minutes smallint NOT NULL DEFAULT 15,
  ADD CONSTRAINT attendance_company_entry_grace CHECK (entry_grace_minutes BETWEEN 0 AND 120),
  ADD CONSTRAINT attendance_company_break_grace CHECK (break_grace_minutes BETWEEN 0 AND 120),
  ADD CONSTRAINT attendance_company_return_grace CHECK (return_grace_minutes BETWEEN 0 AND 120),
  ADD CONSTRAINT attendance_company_exit_grace CHECK (exit_grace_minutes BETWEEN 0 AND 120);
ALTER TABLE public.attendance_shifts ADD COLUMN use_company_grace_policy boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION attendance_private.capture_event_context()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.attendance_employees; s public.attendance_shifts; c public.attendance_companies; shift_snapshot jsonb;
BEGIN
 SELECT * INTO e FROM attendance_employees WHERE id=NEW.employee_id AND company_id=NEW.company_id;
 IF e.id IS NULL THEN RAISE EXCEPTION 'Empleado de otra empresa'; END IF;
 IF NEW.action NOT IN ('entry','break','return','exit','extra_exit','remote_start','remote_end','rest_start','rest_end') THEN RAISE EXCEPTION 'Acción no válida'; END IF;
 IF NEW.action LIKE 'remote_%' AND (NEW.latitude IS NULL OR NEW.longitude IS NULL OR NOT (NEW.latitude BETWEEN -90 AND 90) OR (NEW.longitude IS NULL) OR NOT (NEW.longitude BETWEEN -180 AND 180) OR NEW.gps_accuracy IS NULL OR NOT (NEW.gps_accuracy BETWEEN 0 AND 100000)) THEN RAISE EXCEPTION 'Remoto requiere coordenadas y precisión GPS válidas'; END IF;
 SELECT * INTO s FROM attendance_shifts WHERE id=e.shift_id AND company_id=e.company_id;
 shift_snapshot:=CASE WHEN s.id IS NULL THEN NULL ELSE to_jsonb(s) END;
 IF s.id IS NOT NULL AND s.use_company_grace_policy THEN
  SELECT * INTO c FROM public.attendance_companies WHERE id=s.company_id;
  shift_snapshot:=shift_snapshot||jsonb_build_object('entry_grace_minutes',c.entry_grace_minutes,'break_grace_minutes',c.break_grace_minutes,'return_grace_minutes',c.return_grace_minutes,'exit_grace_minutes',c.exit_grace_minutes);
 END IF;
 NEW.employee_snapshot:=jsonb_build_object('name',e.name,'position',e.position,'department',e.department,'shift',shift_snapshot);
 NEW.day_type:=attendance_calendar_day_type(NEW.company_id,attendance_private.event_workday(NEW.occurred_at,s),e.shift_id);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION attendance_private.capture_event_context() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.capture_event_context() TO service_role;

DO $patch$ DECLARE original text; modified text; BEGIN
 original:=pg_get_functiondef('attendance_private.snapshot_without_tests(uuid,date)'::regprocedure);
 modified:=replace(original,$old$res:=res||jsonb_build_object('company_address',(SELECT c.address FROM public.attendance_companies c WHERE c.id=_company));$old$,$new$res:=res||jsonb_build_object('company_address',(SELECT c.address FROM public.attendance_companies c WHERE c.id=_company),'company_policy',(SELECT jsonb_build_object('entry_grace_minutes',c.entry_grace_minutes,'break_grace_minutes',c.break_grace_minutes,'return_grace_minutes',c.return_grace_minutes,'exit_grace_minutes',c.exit_grace_minutes) FROM public.attendance_companies c WHERE c.id=_company));$new$);
 IF modified=original THEN RAISE EXCEPTION 'No se pudo agregar la política global a la consulta'; END IF;
 EXECUTE modified;
END $patch$;

ALTER FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) RENAME TO dispatch_without_global_policies;
REVOKE ALL ON FUNCTION attendance_private.dispatch_without_global_policies(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.dispatch_without_global_policies(uuid,text,jsonb,uuid) TO service_role;

CREATE FUNCTION attendance_private.dispatch(_company uuid,_operation text,_payload jsonb,_key uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE res jsonb; current_shift public.attendance_shifts; use_global boolean; old public.attendance_receipts; role text; field text; minutes integer; policies jsonb:='{}'::jsonb; previous_hash text; stamp timestamptz:=clock_timestamp();
BEGIN
 IF _operation='save_grace_policy' THEN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
  IF _payload IS NULL OR _key IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
  PERFORM 1 FROM public.attendance_companies WHERE id=_company FOR UPDATE;
  role:=public.attendance_role(_company);
  IF role IS NULL OR role NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
  SELECT * INTO old FROM public.attendance_receipts WHERE actor_id=auth.uid() AND operation_key=_key;
  IF FOUND THEN IF old.company_id<>_company OR old.operation<>_operation OR old.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF; RETURN old.result; END IF;
  FOR field IN SELECT unnest(ARRAY['entry_grace_minutes','break_grace_minutes','return_grace_minutes','exit_grace_minutes']) LOOP
   minutes:=coalesce((_payload->>field)::integer,15);
   IF minutes<0 OR minutes>120 THEN RAISE EXCEPTION 'Las tolerancias deben estar entre 0 y 120 minutos'; END IF;
   policies:=policies||jsonb_build_object(field,minutes);
  END LOOP;
  UPDATE public.attendance_companies SET entry_grace_minutes=(policies->>'entry_grace_minutes')::smallint,break_grace_minutes=(policies->>'break_grace_minutes')::smallint,return_grace_minutes=(policies->>'return_grace_minutes')::smallint,exit_grace_minutes=(policies->>'exit_grace_minutes')::smallint,updated_at=stamp WHERE id=_company;
  res:=jsonb_build_object('ok',true)||policies;
  SELECT hash INTO previous_hash FROM public.attendance_audit WHERE company_id=_company ORDER BY created_at DESC,id DESC LIMIT 1;
  INSERT INTO public.attendance_audit(company_id,actor_id,operation,payload,previous_hash,hash,created_at) VALUES(_company,auth.uid(),_operation,_payload,previous_hash,encode(digest(coalesce(previous_hash,'')||_company::text||auth.uid()::text||_operation||_payload::text||stamp::text,'sha256'),'hex'),stamp);
  INSERT INTO public.attendance_receipts(company_id,actor_id,operation_key,operation,payload,result) VALUES(_company,auth.uid(),_key,_operation,_payload,res);
  RETURN res;
 END IF;
 IF _operation NOT IN ('save_shift','update_shift') THEN RETURN attendance_private.dispatch_without_global_policies(_company,_operation,_payload,_key); END IF;
 IF _operation='update_shift' THEN SELECT * INTO current_shift FROM public.attendance_shifts WHERE id=nullif(_payload->>'id','')::uuid AND company_id=_company; END IF;
 use_global:=coalesce((_payload->>'use_company_grace_policy')::boolean,current_shift.use_company_grace_policy,true);
 res:=attendance_private.dispatch_without_global_policies(_company,_operation,_payload,_key);
 UPDATE public.attendance_shifts SET use_company_grace_policy=use_global,updated_at=clock_timestamp() WHERE id=(res->>'id')::uuid AND company_id=_company;
 IF NOT FOUND THEN RAISE EXCEPTION 'Turno no disponible'; END IF;
 RETURN res;
END $$;
REVOKE ALL ON FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) TO authenticated,service_role;

DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.attendance_companies WHERE entry_grace_minutes<>15 OR break_grace_minutes<>15 OR return_grace_minutes<>15 OR exit_grace_minutes<>15) THEN RAISE EXCEPTION 'Se cambiaron políticas globales existentes'; END IF;
 IF EXISTS(SELECT 1 FROM public.attendance_shifts WHERE NOT use_company_grace_policy) THEN RAISE EXCEPTION 'Se cambiaron turnos existentes'; END IF;
END $$;