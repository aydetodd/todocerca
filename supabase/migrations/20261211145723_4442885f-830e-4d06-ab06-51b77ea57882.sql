ALTER TABLE public.attendance_shifts ADD COLUMN bank_policy text NOT NULL DEFAULT 'strict';
ALTER TABLE public.attendance_events ADD COLUMN bank_entry_id uuid, ADD COLUMN bank_policy text, ADD COLUMN bank_delta_minutes integer, ADD COLUMN bank_balance_minutes integer, ADD COLUMN bank_scheduled_exit timestamptz, ADD COLUMN bank_expected_exit timestamptz;
CREATE TABLE public.attendance_time_bank (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid NOT NULL REFERENCES public.attendance_companies(id), employee_id uuid NOT NULL REFERENCES public.attendance_employees(id),
 entry_id uuid NOT NULL REFERENCES public.attendance_events(id), event_id uuid REFERENCES public.attendance_events(id), kind text NOT NULL, policy text NOT NULL, workday date NOT NULL,
 delta_minutes integer NOT NULL, balance_minutes integer NOT NULL, expected_exit timestamptz NOT NULL, approved_by uuid, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(entry_id,kind), UNIQUE(event_id)
);
REVOKE ALL ON public.attendance_time_bank FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.attendance_time_bank TO service_role;
ALTER TABLE public.attendance_time_bank ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service manages immutable time bank" ON public.attendance_time_bank FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE INDEX attendance_time_bank_employee_week ON public.attendance_time_bank(company_id,employee_id,workday,created_at);
CREATE TRIGGER attendance_time_bank_immutable BEFORE UPDATE OR DELETE ON public.attendance_time_bank FOR EACH ROW EXECUTE FUNCTION public.attendance_immutable();
CREATE FUNCTION attendance_private.time_bank_entry_delta(_scheduled timestamptz,_actual timestamptz) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT trunc(extract(epoch FROM _scheduled-_actual)/60)::integer $$;
CREATE FUNCTION attendance_private.time_bank_schedule(_at timestamptz,_shift jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE d date:=(_at AT TIME ZONE 'America/Hermosillo')::date; local_time time:=(_at AT TIME ZONE 'America/Hermosillo')::time; schedule jsonb; schedules jsonb; a timestamptz; b timestamptz;
BEGIN
 IF _shift IS NULL OR _shift='null'::jsonb THEN RETURN NULL; END IF;
 schedules:=coalesce(_shift->'day_schedules','[]'::jsonb);
 IF jsonb_array_length(schedules)=0 THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('day',value::integer,'start_time',_shift->>'start_time','end_time',_shift->>'end_time')),'[]'::jsonb) INTO schedules FROM jsonb_array_elements_text(coalesce(_shift->'working_days','[0,1,2,3,4,5,6]'::jsonb));
 END IF;
 SELECT value INTO schedule FROM jsonb_array_elements(schedules) WHERE (value->>'day')::integer=extract(dow FROM d-1)::integer AND (value->>'end_time')::time<=(value->>'start_time')::time AND local_time<(value->>'end_time')::time LIMIT 1;
 IF schedule IS NOT NULL THEN d:=d-1; ELSE SELECT value INTO schedule FROM jsonb_array_elements(schedules) WHERE (value->>'day')::integer=extract(dow FROM d)::integer LIMIT 1; END IF;
 IF schedule IS NULL THEN RETURN NULL; END IF;
 a:=(d+(schedule->>'start_time')::time) AT TIME ZONE 'America/Hermosillo'; b:=(d+(schedule->>'end_time')::time) AT TIME ZONE 'America/Hermosillo'; IF b<=a THEN b:=b+interval '1 day'; END IF;
 RETURN jsonb_build_object('workday',d,'start',a,'end',b);
END $$;
CREATE FUNCTION attendance_private.time_bank_context() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE first_event public.attendance_events; schedule jsonb; d date; monday date; opening integer:=0; entry_delta integer; scheduled_exit timestamptz; approval_exit timestamptz;
BEGIN
 NEW.bank_entry_id:=NULL; NEW.bank_policy:=NULL; NEW.bank_delta_minutes:=NULL; NEW.bank_balance_minutes:=NULL; NEW.bank_scheduled_exit:=NULL; NEW.bank_expected_exit:=NULL;
 IF NEW.action NOT IN ('entry','exit','extra_exit') THEN RETURN NEW; END IF;
 PERFORM 1 FROM public.attendance_companies WHERE id=NEW.company_id FOR UPDATE;
 IF NEW.action='entry' THEN
  schedule:=attendance_private.time_bank_schedule(NEW.occurred_at,NEW.employee_snapshot->'shift'); IF schedule IS NULL THEN RETURN NEW; END IF;
  d:=(schedule->>'workday')::date; NEW.bank_policy:=coalesce(NEW.employee_snapshot->'shift'->>'bank_policy','strict');
  IF NEW.bank_policy NOT IN ('automatic','weekly','manual','strict') THEN RAISE EXCEPTION 'Política de Banco de Tiempo no válida'; END IF;
  NEW.bank_entry_id:=NEW.id; NEW.bank_delta_minutes:=attendance_private.time_bank_entry_delta((schedule->>'start')::timestamptz,NEW.occurred_at); scheduled_exit:=(schedule->>'end')::timestamptz;
 ELSE
  SELECT * INTO first_event FROM public.attendance_events WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND action='entry' AND occurred_at>coalesce((SELECT max(occurred_at) FROM public.attendance_events WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND action IN ('exit','extra_exit','remote_end')),'-infinity'::timestamptz) AND occurred_at<=NEW.occurred_at ORDER BY occurred_at,id LIMIT 1;
  IF first_event.bank_policy IS NULL THEN RETURN NEW; END IF;
  NEW.bank_entry_id:=first_event.id; NEW.bank_policy:=first_event.bank_policy; scheduled_exit:=first_event.bank_scheduled_exit;
  schedule:=attendance_private.time_bank_schedule(first_event.occurred_at,first_event.employee_snapshot->'shift'); d:=(schedule->>'workday')::date;
  NEW.bank_delta_minutes:=-attendance_private.time_bank_entry_delta(scheduled_exit,NEW.occurred_at); opening:=first_event.bank_delta_minutes;
  SELECT expected_exit INTO approval_exit FROM public.attendance_time_bank WHERE entry_id=first_event.id AND kind='approval';
 END IF;
 IF NEW.bank_policy='weekly' THEN
  monday:=date_trunc('week',d::timestamp)::date;
  SELECT coalesce(sum(delta_minutes),0)::integer INTO opening FROM public.attendance_time_bank WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND policy='weekly' AND workday>=monday AND workday<monday+7;
 END IF;
 NEW.bank_balance_minutes:=opening+NEW.bank_delta_minutes; NEW.bank_scheduled_exit:=scheduled_exit;
 IF NEW.action='entry' THEN
  NEW.bank_expected_exit:=CASE WHEN NEW.bank_policy IN ('automatic','weekly') THEN scheduled_exit-NEW.bank_balance_minutes*interval '1 minute' ELSE scheduled_exit END;
 ELSE
  NEW.bank_expected_exit:=coalesce(approval_exit,first_event.bank_expected_exit);
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION attendance_private.time_bank_record() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d date; BEGIN
 IF NEW.bank_entry_id IS NULL THEN RETURN NEW; END IF;
 SELECT workday INTO d FROM public.attendance_time_bank WHERE entry_id=NEW.bank_entry_id AND kind='entry';
 IF d IS NULL THEN d:=(attendance_private.time_bank_schedule(NEW.occurred_at,NEW.employee_snapshot->'shift')->>'workday')::date; END IF;
 INSERT INTO public.attendance_time_bank(company_id,employee_id,entry_id,event_id,kind,policy,workday,delta_minutes,balance_minutes,expected_exit) VALUES(NEW.company_id,NEW.employee_id,NEW.bank_entry_id,NEW.id,CASE WHEN NEW.action='entry' THEN 'entry' ELSE 'exit' END,NEW.bank_policy,d,NEW.bank_delta_minutes,NEW.bank_balance_minutes,NEW.bank_expected_exit);
 RETURN NEW;
END $$;
CREATE TRIGGER attendance_time_bank_context BEFORE INSERT ON public.attendance_events FOR EACH ROW EXECUTE FUNCTION attendance_private.time_bank_context();
CREATE TRIGGER attendance_time_bank_record AFTER INSERT ON public.attendance_events FOR EACH ROW EXECUTE FUNCTION attendance_private.time_bank_record();
CREATE FUNCTION attendance_private.time_bank_snapshot(_company uuid,_day date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE r text:=public.attendance_role(_company); balances jsonb:='[]'::jsonb; approvals jsonb; BEGIN
 IF r IS NULL OR r NOT IN ('owner','executive_terminal','supervisor') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF r IN ('owner','executive_terminal') THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('employee_id',x.employee_id,'entry_id',x.entry_id,'policy',x.policy,'workday',x.workday,'balance_minutes',CASE WHEN x.policy='weekly' AND x.workday<date_trunc('week',_day::timestamp)::date THEN 0 ELSE x.balance_minutes END,'expected_exit',CASE WHEN EXISTS(SELECT 1 FROM public.attendance_time_bank c WHERE c.entry_id=x.entry_id AND c.kind='exit') THEN NULL ELSE coalesce((SELECT a.expected_exit FROM public.attendance_time_bank a WHERE a.entry_id=x.entry_id AND a.kind='approval'),x.expected_exit) END,'pending_approval',x.policy='manual' AND NOT EXISTS(SELECT 1 FROM public.attendance_time_bank a WHERE a.entry_id=x.entry_id AND a.kind IN ('approval','exit')))),'[]'::jsonb) INTO balances FROM (SELECT DISTINCT ON(employee_id) * FROM public.attendance_time_bank WHERE company_id=_company ORDER BY employee_id,created_at DESC,id DESC) x;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('entry_id',b.entry_id,'employee_id',b.employee_id,'name',e.employee_snapshot->>'name','workday',b.workday,'delta_minutes',b.delta_minutes,'expected_exit',b.expected_exit,'proposed_exit',b.expected_exit-b.delta_minutes*interval '1 minute') ORDER BY b.created_at),'[]'::jsonb) INTO approvals FROM public.attendance_time_bank b JOIN public.attendance_events e ON e.id=b.entry_id WHERE b.company_id=_company AND b.kind='entry' AND b.policy='manual' AND NOT EXISTS(SELECT 1 FROM public.attendance_time_bank c WHERE c.entry_id=b.entry_id AND c.kind IN ('approval','exit'));
 RETURN jsonb_build_object('time_bank',balances,'time_bank_approvals',approvals);
END $$;
CREATE FUNCTION attendance_private.time_bank_approve(_company uuid,_payload jsonb,_key uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE r text; b public.attendance_time_bank; old public.attendance_receipts; res jsonb; approved_exit timestamptz; previous_hash text; stamp timestamptz:=clock_timestamp(); BEGIN
 IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 IF _key IS NULL OR _payload IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
 PERFORM 1 FROM public.attendance_companies WHERE id=_company FOR UPDATE; r:=public.attendance_role(_company);
 IF r IS NULL OR r NOT IN ('owner','executive_terminal','supervisor') THEN RAISE EXCEPTION 'Sin permiso para aprobar' USING ERRCODE='42501'; END IF;
 SELECT * INTO old FROM public.attendance_receipts WHERE actor_id=auth.uid() AND operation_key=_key;
 IF FOUND THEN IF old.company_id<>_company OR old.operation<>'approve_time_bank' OR old.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF; RETURN old.result; END IF;
 SELECT * INTO b FROM public.attendance_time_bank WHERE entry_id=nullif(_payload->>'entry_id','')::uuid AND company_id=_company AND policy='manual' AND kind='entry' FOR UPDATE;
 IF b.id IS NULL THEN RAISE EXCEPTION 'Neteo manual no disponible para esta empresa'; END IF;
 IF EXISTS(SELECT 1 FROM public.attendance_time_bank WHERE entry_id=b.entry_id AND kind IN ('approval','exit')) THEN RAISE EXCEPTION 'El neteo ya se aprobó o la jornada terminó. No se repitió.'; END IF;
 approved_exit:=b.expected_exit-b.delta_minutes*interval '1 minute';
 INSERT INTO public.attendance_time_bank(company_id,employee_id,entry_id,kind,policy,workday,delta_minutes,balance_minutes,expected_exit,approved_by) VALUES(_company,b.employee_id,b.entry_id,'approval','manual',b.workday,0,b.balance_minutes,approved_exit,auth.uid());
 res:=jsonb_build_object('ok',true,'entry_id',b.entry_id,'expected_exit',approved_exit,'approved_by',auth.uid());
 SELECT hash INTO previous_hash FROM public.attendance_audit WHERE company_id=_company ORDER BY created_at DESC,id DESC LIMIT 1;
 INSERT INTO public.attendance_audit(company_id,actor_id,operation,payload,previous_hash,hash,created_at) VALUES(_company,auth.uid(),'approve_time_bank',_payload,previous_hash,encode(digest(coalesce(previous_hash,'')||_company::text||auth.uid()::text||'approve_time_bank'||_payload::text||stamp::text,'sha256'),'hex'),stamp);
 INSERT INTO public.attendance_receipts(company_id,actor_id,operation_key,operation,payload,result) VALUES(_company,auth.uid(),_key,'approve_time_bank',_payload,res);
 UPDATE public.attendance_companies SET updated_at=clock_timestamp() WHERE id=_company;
 RETURN res;
END $$;
ALTER FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) RENAME TO dispatch_without_time_bank;
REVOKE ALL ON FUNCTION attendance_private.dispatch_without_time_bank(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.dispatch_without_time_bank(uuid,text,jsonb,uuid) TO service_role;
CREATE FUNCTION attendance_private.dispatch(_company uuid,_operation text,_payload jsonb,_key uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r text; policy text; res jsonb; old public.attendance_receipts; BEGIN
 IF _operation='approve_time_bank' THEN RETURN attendance_private.time_bank_approve(_company,_payload,_key); END IF;
 IF _operation NOT IN ('save_shift','update_shift') THEN RETURN attendance_private.dispatch_without_time_bank(_company,_operation,_payload,_key); END IF;
 IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 IF _payload IS NULL OR _key IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
 PERFORM 1 FROM public.attendance_companies WHERE id=_company FOR UPDATE; r:=public.attendance_role(_company);
 IF r IS NULL OR r NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 SELECT * INTO old FROM public.attendance_receipts WHERE actor_id=auth.uid() AND operation_key=_key;
 IF FOUND THEN IF old.company_id<>_company OR old.operation<>_operation OR old.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF; RETURN old.result; END IF;
 policy:=coalesce(_payload->>'bank_policy',CASE WHEN _operation='update_shift' THEN (SELECT bank_policy FROM public.attendance_shifts WHERE id=nullif(_payload->>'id','')::uuid AND company_id=_company) END,'strict');
 IF policy NOT IN ('automatic','weekly','manual','strict') THEN RAISE EXCEPTION 'Elige una política de Banco de Tiempo'; END IF;
 res:=attendance_private.dispatch_without_time_bank(_company,_operation,_payload,_key);
 UPDATE public.attendance_shifts SET bank_policy=policy WHERE id=(res->>'id')::uuid AND company_id=_company;
 UPDATE public.attendance_companies SET updated_at=clock_timestamp() WHERE id=_company;
 RETURN res;
END $$;
REVOKE ALL ON FUNCTION attendance_private.time_bank_entry_delta(timestamptz,timestamptz),attendance_private.time_bank_schedule(timestamptz,jsonb),attendance_private.time_bank_context(),attendance_private.time_bank_record(),attendance_private.time_bank_snapshot(uuid,date),attendance_private.time_bank_approve(uuid,jsonb,uuid),attendance_private.dispatch(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) TO authenticated,service_role;
DO $patch$ DECLARE original text; modified text; BEGIN
 original:=pg_get_functiondef('attendance_private.snapshot_full(uuid,date)'::regprocedure);
 modified:=replace(original,'IF res->>''role''=''supervisor'' THEN RETURN res; END IF;','res:=res||attendance_private.time_bank_snapshot(_company,_day); IF res->>''role''=''supervisor'' THEN RETURN res; END IF;');
 IF modified=original THEN RAISE EXCEPTION 'No se encontró el límite de privacidad del snapshot'; END IF; EXECUTE modified;
 original:=pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure);
 modified:=replace(original,'INSERT INTO attendance_events(company_id,employee_id,actor_id,action,occurred_at,latitude,longitude,gps_accuracy,lot,operation_key)','INSERT INTO attendance_events(company_id,employee_id,actor_id,action,occurred_at,latitude,longitude,gps_accuracy,lot,operation_key)');
 modified:=replace(modified,'ELSIF _operation=''accept_invite'' THEN res:=jsonb_build_object(''ok'',true);','IF chosen IN (''entry'',''exit'') THEN res:=res||coalesce((SELECT jsonb_build_object(''bank_policy'',e.bank_policy,''bank_balance_minutes'',e.bank_balance_minutes,''bank_expected_exit'',e.bank_expected_exit) FROM public.attendance_events e WHERE e.operation_key=_key AND e.actor_id=me AND e.company_id=c.id),''{}''::jsonb); END IF;'||E'\nELSIF _operation=''accept_invite'' THEN res:=jsonb_build_object(''ok'',true);');
 IF modified=original THEN RAISE EXCEPTION 'No se encontró la respuesta del escáner'; END IF; EXECUTE modified;
END $patch$;
DO $$ BEGIN
 IF attendance_private.time_bank_entry_delta('2026-12-11T08:00:00-07:00','2026-12-11T07:45:00-07:00')<>15 THEN RAISE EXCEPTION 'Entrada temprana incorrecta'; END IF;
 IF attendance_private.time_bank_entry_delta('2026-12-11T08:00:00-07:00','2026-12-11T08:10:00-07:00')<>-10 THEN RAISE EXCEPTION 'Entrada tardía incorrecta'; END IF;
 IF EXISTS(SELECT 1 FROM public.attendance_events WHERE bank_policy IS NOT NULL) THEN RAISE EXCEPTION 'Se modificó el historial'; END IF;
 IF EXISTS(SELECT 1 FROM public.attendance_shifts WHERE bank_policy<>'strict') THEN RAISE EXCEPTION 'Se cambiaron políticas existentes'; END IF;
 IF has_table_privilege('authenticated','public.attendance_time_bank','INSERT') OR has_table_privilege('anon','public.attendance_time_bank','SELECT') THEN RAISE EXCEPTION 'Banco expuesto al cliente'; END IF;
END $$;