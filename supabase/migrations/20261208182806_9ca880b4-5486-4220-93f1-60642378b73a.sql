ALTER TABLE public.attendance_shifts ADD COLUMN template_hours integer, ADD COLUMN free_rest boolean, ADD COLUMN weekly_limit_hours numeric NOT NULL DEFAULT 48;
ALTER TABLE public.attendance_events ADD COLUMN effective_seconds bigint, ADD COLUMN automatic_overtime_minutes integer, ADD COLUMN workday date;

CREATE FUNCTION attendance_private.protocol_validate(_payload jsonb) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE h integer:=nullif(_payload->>'template_hours','')::integer; lim numeric:=coalesce((_payload->>'weekly_limit_hours')::numeric,48); s jsonb; a integer; b integer; duration integer; rest_a integer; rest_n integer;
BEGIN
 IF h IS NULL THEN RETURN; END IF;
 IF h NOT IN (8,12,24) OR lim IS NULL OR lim<=0 OR lim>168 OR lim::text='NaN' THEN RAISE EXCEPTION 'Revisa la plantilla y el máximo semanal'; END IF;
 IF h IN (12,24) AND jsonb_typeof(_payload->'free_rest') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Indica si puede salir durante el reposo'; END IF;
 FOR s IN SELECT value FROM jsonb_array_elements(_payload->'day_schedules') LOOP
 a:=extract(epoch FROM (s->>'start_time')::time)/60; b:=extract(epoch FROM (s->>'end_time')::time)/60; duration:=b-a; IF duration<=0 THEN duration:=duration+1440; END IF;
 IF duration<>h*60 THEN RAISE EXCEPTION 'Cada día debe durar % horas',h; END IF;
 IF nullif(s->>'break_start','') IS NOT NULL THEN
 rest_a:=extract(epoch FROM (s->>'break_start')::time)/60-a; IF rest_a<0 THEN rest_a:=rest_a+1440; END IF;
 rest_n:=extract(epoch FROM (s->>'break_end')::time)/60-extract(epoch FROM (s->>'break_start')::time)/60; IF rest_n<=0 THEN rest_n:=rest_n+1440; END IF;
 IF rest_a+rest_n>duration OR rest_n>=duration THEN RAISE EXCEPTION 'El reposo debe estar dentro de la jornada y ser menor que ella'; END IF;
 END IF;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION attendance_private.protocol_validate(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.protocol_validate(jsonb) TO service_role;

DO $patch$
DECLARE body text; original text;
BEGIN
 SELECT pg_get_functiondef('attendance_private.dispatch(uuid,text,jsonb,uuid)'::regprocedure) INTO body; original:=body;
 body:=replace(body,'IF _operation IN (''save_shift'',''update_shift'') THEN','IF _operation IN (''save_shift'',''update_shift'') THEN PERFORM attendance_private.protocol_validate(_payload);');
 body:=replace(body,'IF item->>''start_time''=item->>''end_time'' THEN','IF item->>''start_time''=item->>''end_time'' AND coalesce((_payload->>''template_hours'')::integer,0)<>24 THEN');
 body:=replace(body,'day_schedules=_payload->''day_schedules'' WHERE','day_schedules=_payload->''day_schedules'',template_hours=nullif(_payload->>''template_hours'','''')::integer,free_rest=CASE WHEN nullif(_payload->>''template_hours'','''') IS NULL THEN NULL ELSE coalesce((_payload->>''free_rest'')::boolean,false) END,weekly_limit_hours=coalesce((_payload->>''weekly_limit_hours'')::numeric,48) WHERE');
 IF body=original OR position('template_hours=nullif' IN body)=0 THEN RAISE EXCEPTION 'No se pudo actualizar el guardado'; END IF; EXECUTE body;
 SELECT pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure) INTO body;
 body:=replace(body,'''entry'',''break'',''return'',''exit'',''extra_exit'',''remote''','''entry'',''break'',''return'',''exit'',''remote'',''rest_start'',''rest_end''');
 EXECUTE body;
 SELECT pg_get_functiondef('attendance_private.capture_event_context()'::regprocedure) INTO body;
 body:=replace(body,'''entry'',''break'',''return'',''exit'',''extra_exit'',''remote_start'',''remote_end''','''entry'',''break'',''return'',''exit'',''extra_exit'',''remote_start'',''remote_end'',''rest_start'',''rest_end''');
 EXECUTE body;
END $patch$;

CREATE FUNCTION attendance_private.protocol_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE first_event attendance_events; last_event attendance_events; e attendance_events; sh jsonb; schedule jsonb; d date; a timestamptz; b timestamptz; rest_a timestamptz; rest_b timestamptz; segment timestamptz; total numeric:=0; seconds numeric; expected numeric; prior_seconds numeric; daily_extra numeric; weekly_extra numeric; lim numeric; free boolean;
BEGIN
 SELECT * INTO last_event FROM attendance_events WHERE employee_id=NEW.employee_id AND company_id=NEW.company_id ORDER BY occurred_at DESC LIMIT 1;
 IF NEW.action IN ('rest_start','rest_end') THEN
 IF last_event.id IS NULL OR last_event.action IN ('exit','extra_exit','remote_end') THEN RAISE EXCEPTION 'Primero registra la entrada'; END IF;
 IF NEW.action='rest_start' AND last_event.action IN ('break','rest_start') THEN RAISE EXCEPTION 'El descanso ya comenzó'; END IF;
 IF NEW.action='rest_end' AND last_event.action<>'rest_start' THEN RAISE EXCEPTION 'Primero registra Inicio de Reposo'; END IF;
 END IF;
 IF NEW.action NOT IN ('exit','remote_end') THEN RETURN NEW; END IF;
 SELECT * INTO first_event FROM attendance_events WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND action IN ('entry','remote_start') AND occurred_at>coalesce((SELECT max(occurred_at) FROM attendance_events WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND action IN ('exit','extra_exit','remote_end')),'-infinity'::timestamptz) ORDER BY occurred_at LIMIT 1;
 IF first_event.id IS NULL THEN RETURN NEW; END IF;
 sh:=first_event.employee_snapshot->'shift'; IF nullif(sh->>'template_hours','') IS NULL THEN RETURN NEW; END IF;
 free:=coalesce((sh->>'free_rest')::boolean,false); lim:=coalesce((sh->>'weekly_limit_hours')::numeric,48);
 d:=(first_event.occurred_at AT TIME ZONE 'America/Hermosillo')::date;
 SELECT value INTO schedule FROM jsonb_array_elements(sh->'day_schedules') WHERE (value->>'day')::integer=extract(dow FROM d)::integer;
 -- An entry after midnight can belong to yesterday's overnight/24h schedule.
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
 FOR e IN SELECT * FROM attendance_events WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND occurred_at>first_event.occurred_at AND occurred_at<NEW.occurred_at AND action IN ('entry','break','return','rest_start','rest_end') UNION ALL SELECT NEW ORDER BY occurred_at LOOP
 IF segment IS NOT NULL AND (e.action IN ('exit','remote_end','entry','return','rest_end') OR (free AND e.action IN ('break','rest_start'))) THEN
 seconds:=greatest(0,extract(epoch FROM e.occurred_at-segment));
 IF rest_a IS NOT NULL AND first_event.action<>'remote_start' THEN seconds:=seconds-greatest(0,extract(epoch FROM least(e.occurred_at,rest_b)-greatest(segment,rest_a))); END IF;
 total:=total+greatest(0,seconds); segment:=NULL;
 END IF;
 IF e.action IN ('entry','return','rest_end') THEN segment:=e.occurred_at; END IF;
 END LOOP;
 NEW.effective_seconds:=floor(total);
 expected:=CASE WHEN a IS NULL THEN total ELSE extract(epoch FROM b-a)-CASE WHEN rest_a IS NOT NULL THEN extract(epoch FROM rest_b-rest_a) ELSE 0 END END;
 daily_extra:=greatest(0,total-expected); IF daily_extra<=900 THEN daily_extra:=0; END IF;
 SELECT coalesce(sum(effective_seconds),0) INTO prior_seconds FROM attendance_events WHERE company_id=NEW.company_id AND employee_id=NEW.employee_id AND workday>=date_trunc('week',d::timestamp)::date AND workday<date_trunc('week',d::timestamp)::date+7;
 weekly_extra:=greatest(0,prior_seconds+total-lim*3600)-greatest(0,prior_seconds-lim*3600);
 NEW.automatic_overtime_minutes:=floor(greatest(daily_extra,weekly_extra)/60);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION attendance_private.protocol_event() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.protocol_event() TO service_role;
CREATE TRIGGER attendance_protocol_event BEFORE INSERT ON public.attendance_events FOR EACH ROW EXECUTE FUNCTION attendance_private.protocol_event();