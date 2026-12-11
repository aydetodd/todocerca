CREATE OR REPLACE FUNCTION attendance_private.weekly_limit_cap(_day date)
RETURNS numeric LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN _day <= DATE '2026-12-31' THEN 48 ELSE 46 END;
$$;
REVOKE ALL ON FUNCTION attendance_private.weekly_limit_cap(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.weekly_limit_cap(date) TO service_role;

ALTER TABLE public.attendance_shifts
  ALTER COLUMN weekly_limit_hours SET DEFAULT attendance_private.weekly_limit_cap((now() AT TIME ZONE 'America/Hermosillo')::date);

CREATE OR REPLACE FUNCTION attendance_private.protocol_validate(_payload jsonb)
RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE h integer:=nullif(_payload->>'template_hours','')::integer; max_lim numeric:=attendance_private.weekly_limit_cap((now() AT TIME ZONE 'America/Hermosillo')::date); lim numeric:=coalesce((_payload->>'weekly_limit_hours')::numeric,max_lim); s jsonb; a integer; b integer; duration integer; rest_a integer; rest_n integer;
BEGIN
 IF lim IS NULL OR lim<=0 OR lim>max_lim OR lim::text='NaN' THEN RAISE EXCEPTION 'Revisa el máximo semanal'; END IF; IF h IS NULL THEN RETURN; END IF;
 IF h NOT IN (8,12,24) OR lim IS NULL OR lim<=0 OR lim>max_lim OR lim::text='NaN' THEN RAISE EXCEPTION 'Revisa la plantilla y el máximo semanal'; END IF;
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

DO $patch$
DECLARE body text; original text;
BEGIN
  SELECT pg_get_functiondef('attendance_private.dispatch(uuid,text,jsonb,uuid)'::regprocedure) INTO body; original:=body;
  body:=replace(body,$old$weekly_limit_hours=coalesce((_payload->>'weekly_limit_hours')::numeric,46)$old$,$new$weekly_limit_hours=coalesce((_payload->>'weekly_limit_hours')::numeric,attendance_private.weekly_limit_cap((now() AT TIME ZONE 'America/Hermosillo')::date))$new$);
  IF body=original THEN RAISE EXCEPTION 'No se pudo actualizar el guardado semanal'; END IF;
  EXECUTE body;

  SELECT pg_get_functiondef('attendance_private.protocol_event()'::regprocedure) INTO body; original:=body;
  body:=replace(body,$old$free:=coalesce((sh->>'free_rest')::boolean,false); lim:=coalesce((sh->>'weekly_limit_hours')::numeric,46);$old$,$new$free:=coalesce((sh->>'free_rest')::boolean,false);$new$);
  body:=replace(body,$old$d:=(first_event.occurred_at AT TIME ZONE 'America/Hermosillo')::date;$old$,$new$d:=(first_event.occurred_at AT TIME ZONE 'America/Hermosillo')::date; lim:=least(coalesce((sh->>'weekly_limit_hours')::numeric,attendance_private.weekly_limit_cap(d)),attendance_private.weekly_limit_cap(d));$new$);
  IF body=original OR position('lim:=least(coalesce' IN body)=0 THEN RAISE EXCEPTION 'No se pudo actualizar el cálculo semanal'; END IF;
  EXECUTE body;
END $patch$;