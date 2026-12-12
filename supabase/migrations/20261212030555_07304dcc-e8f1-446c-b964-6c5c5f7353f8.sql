ALTER TABLE public.attendance_shifts
  ADD COLUMN entry_grace_minutes smallint NOT NULL DEFAULT 15,
  ADD COLUMN break_grace_minutes smallint NOT NULL DEFAULT 15,
  ADD COLUMN return_grace_minutes smallint NOT NULL DEFAULT 15,
  ADD COLUMN exit_grace_minutes smallint NOT NULL DEFAULT 15,
  ADD CONSTRAINT attendance_shift_entry_grace CHECK (entry_grace_minutes BETWEEN 0 AND 120),
  ADD CONSTRAINT attendance_shift_break_grace CHECK (break_grace_minutes BETWEEN 0 AND 120),
  ADD CONSTRAINT attendance_shift_return_grace CHECK (return_grace_minutes BETWEEN 0 AND 120),
  ADD CONSTRAINT attendance_shift_exit_grace CHECK (exit_grace_minutes BETWEEN 0 AND 120);

ALTER TABLE public.attendance_events
  ADD COLUMN overtime_double_minutes integer,
  ADD COLUMN overtime_triple_minutes integer,
  ADD CONSTRAINT attendance_overtime_double_nonnegative CHECK (overtime_double_minutes IS NULL OR overtime_double_minutes >= 0),
  ADD CONSTRAINT attendance_overtime_triple_nonnegative CHECK (overtime_triple_minutes IS NULL OR overtime_triple_minutes >= 0);

CREATE OR REPLACE FUNCTION attendance_private.protocol_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE first_event attendance_events; last_event attendance_events; e attendance_events; sh jsonb; schedule jsonb; d date; a timestamptz; b timestamptz; rest_a timestamptz; rest_b timestamptz; segment timestamptz; total numeric:=0; seconds numeric; expected numeric; prior_seconds numeric; daily_extra numeric; weekly_extra numeric; lim numeric; free boolean; exit_grace numeric;
BEGIN
 SELECT * INTO last_event FROM attendance_events WHERE employee_id=NEW.employee_id AND company_id=NEW.company_id ORDER BY occurred_at DESC, CASE WHEN action IN ('exit','extra_exit','remote_end') THEN 1 ELSE 0 END LIMIT 1;
 IF NEW.action IN ('rest_start','rest_end') THEN
  IF last_event.id IS NULL OR last_event.action IN ('exit','extra_exit','remote_end') THEN RAISE EXCEPTION 'Primero registra la entrada'; END IF;
  IF NEW.action='rest_start' AND last_event.action IN ('break','rest_start') THEN RAISE EXCEPTION 'El descanso ya comenzó'; END IF;
  IF NEW.action='rest_end' AND last_event.action<>'rest_start' THEN RAISE EXCEPTION 'Primero registra Inicio de Reposo'; END IF;
 END IF;
 IF NEW.action NOT IN ('exit','remote_end') THEN RETURN NEW; END IF;
 SELECT * INTO first_event FROM attendance_events WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND action IN ('entry','remote_start') AND occurred_at>=coalesce((SELECT max(occurred_at) FROM attendance_events WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND action IN ('exit','extra_exit','remote_end')),'-infinity'::timestamptz) ORDER BY occurred_at LIMIT 1;
 IF first_event.id IS NULL THEN RETURN NEW; END IF;
 sh:=first_event.employee_snapshot->'shift'; IF sh IS NULL OR sh='null'::jsonb THEN RETURN NEW; END IF;
 free:=coalesce((sh->>'free_rest')::boolean,false);
 exit_grace:=greatest(0,least(120,coalesce((sh->>'exit_grace_minutes')::numeric,15)))*60;
 d:=(first_event.occurred_at AT TIME ZONE 'America/Hermosillo')::date; lim:=least(coalesce((sh->>'weekly_limit_hours')::numeric,attendance_private.weekly_limit_cap(d)),attendance_private.weekly_limit_cap(d));
 SELECT value INTO schedule FROM jsonb_array_elements(sh->'day_schedules') WHERE (value->>'day')::integer=extract(dow FROM d)::integer;
 IF schedule IS NULL OR (schedule->>'start_time')::time>(first_event.occurred_at AT TIME ZONE 'America/Hermosillo')::time THEN
  SELECT value INTO schedule FROM jsonb_array_elements(sh->'day_schedules') WHERE (value->>'day')::integer=extract(dow FROM d-1)::integer AND (value->>'end_time')::time<=(value->>'start_time')::time AND (first_event.occurred_at AT TIME ZONE 'America/Hermosillo')::time<(value->>'end_time')::time;
  IF schedule IS NOT NULL THEN d:=d-1; ELSE SELECT value INTO schedule FROM jsonb_array_elements(sh->'day_schedules') WHERE (value->>'day')::integer=extract(dow FROM d)::integer; END IF;
 END IF;
 NEW.workday:=d;
 IF schedule IS NOT NULL THEN
  a:=(d+(schedule->>'start_time')::time) AT TIME ZONE 'America/Hermosillo';
  b:=(d+(schedule->>'end_time')::time) AT TIME ZONE 'America/Hermosillo'; IF b<=a THEN b:=b+interval '1 day'; END IF;
  IF free AND nullif(schedule->>'break_start','') IS NOT NULL THEN
   rest_a:=(d+(schedule->>'break_start')::time) AT TIME ZONE 'America/Hermosillo'; IF rest_a<a THEN rest_a:=rest_a+interval '1 day'; END IF;
   rest_b:=(d+(schedule->>'break_end')::time) AT TIME ZONE 'America/Hermosillo'; IF rest_b<=rest_a THEN rest_b:=rest_b+interval '1 day'; END IF;
  END IF;
 END IF;
 segment:=first_event.occurred_at;
 FOR e IN SELECT * FROM attendance_events WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND occurred_at>first_event.occurred_at AND occurred_at<NEW.occurred_at AND action IN ('entry','break','return','rest_start','rest_end') UNION ALL SELECT (NEW::public.attendance_events).* ORDER BY occurred_at LOOP
  IF segment IS NOT NULL AND (e.action IN ('exit','remote_end','entry','return','rest_end') OR (free AND e.action IN ('break','rest_start'))) THEN
   seconds:=greatest(0,extract(epoch FROM e.occurred_at-segment));
   IF rest_a IS NOT NULL AND first_event.action<>'remote_start' THEN seconds:=seconds-greatest(0,extract(epoch FROM least(e.occurred_at,rest_b)-greatest(segment,rest_a))); END IF;
   total:=total+greatest(0,seconds); segment:=NULL;
  END IF;
  IF e.action IN ('entry','return','rest_end') THEN segment:=e.occurred_at; END IF;
 END LOOP;
 IF nullif(sh->>'template_hours','') IS NULL THEN NEW.effective_seconds:=NULL; NEW.automatic_overtime_minutes:=CASE WHEN b IS NULL OR extract(epoch FROM NEW.occurred_at-b)<=exit_grace THEN 0 ELSE floor(extract(epoch FROM NEW.occurred_at-b)/60)::integer END; RETURN NEW; END IF;
 NEW.effective_seconds:=floor(total);
 expected:=CASE WHEN a IS NULL THEN total ELSE extract(epoch FROM b-a)-CASE WHEN rest_a IS NOT NULL THEN extract(epoch FROM rest_b-rest_a) ELSE 0 END END;
 daily_extra:=greatest(0,total-expected); IF daily_extra<=exit_grace THEN daily_extra:=0; END IF;
 SELECT coalesce(sum(effective_seconds),0) INTO prior_seconds FROM attendance_events WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND workday>=date_trunc('week',d::timestamp)::date AND workday<date_trunc('week',d::timestamp)::date+7;
 weekly_extra:=greatest(0,prior_seconds+total-lim*3600)-greatest(0,prior_seconds-lim*3600);
 NEW.automatic_overtime_minutes:=floor(greatest(daily_extra,weekly_extra)/60);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION attendance_private.protocol_event() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.protocol_event() TO service_role;

CREATE FUNCTION attendance_private.overtime_payment_context()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d date; monday date; prior integer:=0; extra integer;
BEGIN
 NEW.overtime_double_minutes:=NULL; NEW.overtime_triple_minutes:=NULL;
 IF NEW.action NOT IN ('exit','extra_exit','remote_end') OR NEW.automatic_overtime_minutes IS NULL THEN RETURN NEW; END IF;
 PERFORM 1 FROM public.attendance_companies WHERE id=NEW.company_id FOR UPDATE;
 d:=coalesce(NEW.workday,(NEW.occurred_at AT TIME ZONE 'America/Hermosillo')::date);
 monday:=date_trunc('week',d::timestamp)::date;
 SELECT coalesce(sum(CASE WHEN overtime_double_minutes IS NULL AND overtime_triple_minutes IS NULL THEN coalesce(automatic_overtime_minutes,0) ELSE coalesce(overtime_double_minutes,0)+coalesce(overtime_triple_minutes,0) END),0)::integer
 INTO prior FROM public.attendance_events
 WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND action IN ('exit','extra_exit','remote_end') AND workday>=monday AND workday<monday+7;
 extra:=greatest(0,NEW.automatic_overtime_minutes);
 NEW.overtime_double_minutes:=least(extra,greatest(0,540-prior));
 NEW.overtime_triple_minutes:=extra-NEW.overtime_double_minutes;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION attendance_private.overtime_payment_context() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.overtime_payment_context() TO service_role;
CREATE TRIGGER attendance_z_overtime_payment BEFORE INSERT ON public.attendance_events FOR EACH ROW EXECUTE FUNCTION attendance_private.overtime_payment_context();

ALTER FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) RENAME TO dispatch_without_policies;
REVOKE ALL ON FUNCTION attendance_private.dispatch_without_policies(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.dispatch_without_policies(uuid,text,jsonb,uuid) TO service_role;

CREATE FUNCTION attendance_private.dispatch(_company uuid,_operation text,_payload jsonb,_key uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE res jsonb; current_shift public.attendance_shifts; current_json jsonb:='{}'::jsonb; policies jsonb:='{}'::jsonb; field text; minutes integer;
BEGIN
 IF _operation NOT IN ('save_shift','update_shift') THEN RETURN attendance_private.dispatch_without_policies(_company,_operation,_payload,_key); END IF;
 IF _operation='update_shift' THEN
  SELECT * INTO current_shift FROM public.attendance_shifts WHERE id=nullif(_payload->>'id','')::uuid AND company_id=_company;
  current_json:=coalesce(to_jsonb(current_shift),'{}'::jsonb);
 END IF;
 FOR field IN SELECT unnest(ARRAY['entry_grace_minutes','break_grace_minutes','return_grace_minutes','exit_grace_minutes']) LOOP
  minutes:=coalesce((_payload->>field)::integer,(current_json->>field)::integer,15);
  IF minutes<0 OR minutes>120 THEN RAISE EXCEPTION 'Las tolerancias deben estar entre 0 y 120 minutos'; END IF;
  policies:=policies||jsonb_build_object(field,minutes);
 END LOOP;
 res:=attendance_private.dispatch_without_policies(_company,_operation,_payload,_key);
 UPDATE public.attendance_shifts SET
  entry_grace_minutes=(policies->>'entry_grace_minutes')::smallint,
  break_grace_minutes=(policies->>'break_grace_minutes')::smallint,
  return_grace_minutes=(policies->>'return_grace_minutes')::smallint,
  exit_grace_minutes=(policies->>'exit_grace_minutes')::smallint,
  updated_at=clock_timestamp()
 WHERE id=(res->>'id')::uuid AND company_id=_company;
 IF NOT FOUND THEN RAISE EXCEPTION 'Turno no disponible'; END IF;
 RETURN res;
END $$;
REVOKE ALL ON FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) TO authenticated,service_role;

DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.attendance_shifts WHERE entry_grace_minutes<>15 OR break_grace_minutes<>15 OR return_grace_minutes<>15 OR exit_grace_minutes<>15) THEN RAISE EXCEPTION 'Se cambiaron políticas existentes'; END IF;
 IF EXISTS(SELECT 1 FROM public.attendance_events WHERE overtime_double_minutes IS NOT NULL OR overtime_triple_minutes IS NOT NULL) THEN RAISE EXCEPTION 'Se modificó el historial'; END IF;
END $$;