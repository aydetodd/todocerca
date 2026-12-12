ALTER TABLE public.attendance_companies
  ADD COLUMN weekly_double_overtime_limit_minutes integer NOT NULL DEFAULT 540,
  ADD COLUMN overtime_double_factor numeric(4,1) NOT NULL DEFAULT 2,
  ADD COLUMN overtime_triple_factor numeric(4,1) NOT NULL DEFAULT 3,
  ADD CONSTRAINT attendance_company_overtime_limit CHECK (weekly_double_overtime_limit_minutes BETWEEN 0 AND 10080),
  ADD CONSTRAINT attendance_company_double_factor CHECK (overtime_double_factor BETWEEN 1 AND 10),
  ADD CONSTRAINT attendance_company_triple_factor CHECK (overtime_triple_factor BETWEEN 1 AND 10);
ALTER TABLE public.attendance_events
  ADD COLUMN overtime_double_limit_minutes integer,
  ADD COLUMN overtime_double_factor numeric(4,1),
  ADD COLUMN overtime_triple_factor numeric(4,1);

CREATE OR REPLACE FUNCTION attendance_private.capture_event_context()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.attendance_employees; s public.attendance_shifts; c public.attendance_companies; shift_snapshot jsonb;
BEGIN
 SELECT * INTO e FROM attendance_employees WHERE id=NEW.employee_id AND company_id=NEW.company_id;
 IF e.id IS NULL THEN RAISE EXCEPTION 'Empleado de otra empresa'; END IF;
 IF NEW.action NOT IN ('entry','break','return','exit','extra_exit','remote_start','remote_end','rest_start','rest_end') THEN RAISE EXCEPTION 'Acción no válida'; END IF;
 IF NEW.action LIKE 'remote_%' AND (NEW.latitude IS NULL OR NEW.longitude IS NULL OR NOT (NEW.latitude BETWEEN -90 AND 90) OR NEW.longitude IS NULL OR NOT (NEW.longitude BETWEEN -180 AND 180) OR NEW.gps_accuracy IS NULL OR NOT (NEW.gps_accuracy BETWEEN 0 AND 100000)) THEN RAISE EXCEPTION 'Remoto requiere coordenadas y precisión GPS válidas'; END IF;
 SELECT * INTO s FROM attendance_shifts WHERE id=e.shift_id AND company_id=e.company_id;
 SELECT * INTO c FROM public.attendance_companies WHERE id=NEW.company_id;
 shift_snapshot:=CASE WHEN s.id IS NULL THEN NULL ELSE to_jsonb(s) END;
 IF s.id IS NOT NULL AND s.use_company_grace_policy THEN
  shift_snapshot:=shift_snapshot||jsonb_build_object('entry_grace_minutes',c.entry_grace_minutes,'break_grace_minutes',c.break_grace_minutes,'return_grace_minutes',c.return_grace_minutes,'exit_grace_minutes',c.exit_grace_minutes);
 END IF;
 NEW.employee_snapshot:=jsonb_build_object('name',e.name,'position',e.position,'department',e.department,'shift',shift_snapshot);
 NEW.overtime_double_limit_minutes:=c.weekly_double_overtime_limit_minutes;
 NEW.overtime_double_factor:=c.overtime_double_factor;
 NEW.overtime_triple_factor:=c.overtime_triple_factor;
 NEW.day_type:=attendance_calendar_day_type(NEW.company_id,attendance_private.event_workday(NEW.occurred_at,s),e.shift_id);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION attendance_private.capture_event_context() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.capture_event_context() TO service_role;

CREATE OR REPLACE FUNCTION attendance_private.overtime_payment_context()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d date; monday date; prior integer:=0; extra integer; first_limit integer;
BEGIN
 NEW.overtime_double_minutes:=NULL; NEW.overtime_triple_minutes:=NULL;
 IF NEW.action NOT IN ('exit','extra_exit','remote_end') OR NEW.automatic_overtime_minutes IS NULL THEN RETURN NEW; END IF;
 PERFORM 1 FROM public.attendance_companies WHERE id=NEW.company_id FOR UPDATE;
 d:=coalesce(NEW.workday,(NEW.occurred_at AT TIME ZONE 'America/Hermosillo')::date);
 monday:=date_trunc('week',d::timestamp)::date;
 first_limit:=greatest(0,least(10080,coalesce(NEW.overtime_double_limit_minutes,540)));
 SELECT coalesce(sum(CASE WHEN overtime_double_minutes IS NULL AND overtime_triple_minutes IS NULL THEN coalesce(automatic_overtime_minutes,0) ELSE coalesce(overtime_double_minutes,0)+coalesce(overtime_triple_minutes,0) END),0)::integer
 INTO prior FROM public.attendance_events
 WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND action IN ('exit','extra_exit','remote_end') AND workday>=monday AND workday<monday+7;
 extra:=greatest(0,NEW.automatic_overtime_minutes);
 NEW.overtime_double_minutes:=least(extra,greatest(0,first_limit-prior));
 NEW.overtime_triple_minutes:=extra-NEW.overtime_double_minutes;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION attendance_private.overtime_payment_context() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.overtime_payment_context() TO service_role;

DO $patch$ DECLARE original text; modified text; BEGIN
 original:=pg_get_functiondef('attendance_private.snapshot_without_tests(uuid,date)'::regprocedure);
 modified:=replace(original,$old$'exit_grace_minutes',c.exit_grace_minutes) FROM public.attendance_companies$old$,$new$'exit_grace_minutes',c.exit_grace_minutes,'weekly_double_overtime_limit_minutes',c.weekly_double_overtime_limit_minutes,'overtime_double_factor',c.overtime_double_factor,'overtime_triple_factor',c.overtime_triple_factor) FROM public.attendance_companies$new$);
 IF modified=original THEN RAISE EXCEPTION 'No se pudo exponer la regla de tiempo extra a la empresa'; END IF;
 EXECUTE modified;
END $patch$;

CREATE OR REPLACE FUNCTION attendance_private.dispatch(_company uuid,_operation text,_payload jsonb,_key uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE res jsonb; current_shift public.attendance_shifts; current_company public.attendance_companies; use_global boolean; old public.attendance_receipts; role text; field text; minutes integer; policies jsonb:='{}'::jsonb; previous_hash text; stamp timestamptz:=clock_timestamp(); first_limit integer; first_factor numeric; excess_factor numeric;
BEGIN
 IF _operation='save_grace_policy' THEN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
  IF _payload IS NULL OR _key IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
  SELECT * INTO current_company FROM public.attendance_companies WHERE id=_company FOR UPDATE;
  role:=public.attendance_role(_company);
  IF current_company.id IS NULL OR role IS NULL OR role NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
  SELECT * INTO old FROM public.attendance_receipts WHERE actor_id=auth.uid() AND operation_key=_key;
  IF FOUND THEN IF old.company_id<>_company OR old.operation<>_operation OR old.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF; RETURN old.result; END IF;
  FOR field IN SELECT unnest(ARRAY['entry_grace_minutes','break_grace_minutes','return_grace_minutes','exit_grace_minutes']) LOOP
   minutes:=coalesce((_payload->>field)::integer,15);
   IF minutes<0 OR minutes>120 THEN RAISE EXCEPTION 'Las tolerancias deben estar entre 0 y 120 minutos'; END IF;
   policies:=policies||jsonb_build_object(field,minutes);
  END LOOP;
  first_limit:=coalesce((_payload->>'weekly_double_overtime_limit_minutes')::integer,current_company.weekly_double_overtime_limit_minutes);
  first_factor:=coalesce((_payload->>'overtime_double_factor')::numeric,current_company.overtime_double_factor);
  excess_factor:=coalesce((_payload->>'overtime_triple_factor')::numeric,current_company.overtime_triple_factor);
  IF first_limit<0 OR first_limit>10080 THEN RAISE EXCEPTION 'El límite semanal debe estar entre 0 y 10080 minutos'; END IF;
  IF first_factor<1 OR first_factor>10 OR excess_factor<1 OR excess_factor>10 THEN RAISE EXCEPTION 'Los factores deben estar entre 1 y 10'; END IF;
  policies:=policies||jsonb_build_object('weekly_double_overtime_limit_minutes',first_limit,'overtime_double_factor',first_factor,'overtime_triple_factor',excess_factor);
  UPDATE public.attendance_companies SET entry_grace_minutes=(policies->>'entry_grace_minutes')::smallint,break_grace_minutes=(policies->>'break_grace_minutes')::smallint,return_grace_minutes=(policies->>'return_grace_minutes')::smallint,exit_grace_minutes=(policies->>'exit_grace_minutes')::smallint,weekly_double_overtime_limit_minutes=first_limit,overtime_double_factor=first_factor,overtime_triple_factor=excess_factor,updated_at=stamp WHERE id=_company;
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
 IF EXISTS(SELECT 1 FROM public.attendance_companies WHERE weekly_double_overtime_limit_minutes<>540 OR overtime_double_factor<>2 OR overtime_triple_factor<>3) THEN RAISE EXCEPTION 'Se cambiaron reglas de tiempo extra existentes'; END IF;
 IF EXISTS(SELECT 1 FROM public.attendance_events WHERE overtime_double_limit_minutes IS NOT NULL OR overtime_double_factor IS NOT NULL OR overtime_triple_factor IS NOT NULL) THEN RAISE EXCEPTION 'Se modificó el historial'; END IF;
END $$;