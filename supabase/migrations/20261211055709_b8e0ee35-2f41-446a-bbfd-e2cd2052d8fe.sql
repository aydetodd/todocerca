CREATE TABLE public.attendance_calendar_days (
 id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
 company_id uuid NOT NULL REFERENCES public.attendance_companies(id) ON DELETE CASCADE,
 day date NOT NULL,
 day_type text NOT NULL,
 name text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(company_id,day)
);
GRANT SELECT ON public.attendance_calendar_days TO authenticated;
GRANT ALL ON public.attendance_calendar_days TO service_role;
ALTER TABLE public.attendance_calendar_days ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Managers view company calendar" ON public.attendance_calendar_days FOR SELECT TO authenticated USING (public.attendance_role(company_id) IN ('owner','executive_terminal'));
CREATE TRIGGER update_attendance_calendar_days_updated_at BEFORE UPDATE ON public.attendance_calendar_days FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.attendance_events ADD COLUMN day_type text;
ALTER TABLE public.attendance_shifts ADD COLUMN rest_weekday smallint;
UPDATE public.attendance_shifts s SET rest_weekday=COALESCE((SELECT d FROM generate_series(0,6) d WHERE NOT d=ANY(s.working_days) ORDER BY d LIMIT 1),0);
ALTER TABLE public.attendance_shifts ALTER COLUMN rest_weekday SET DEFAULT 0;
ALTER TABLE public.attendance_shifts ALTER COLUMN rest_weekday SET NOT NULL;

CREATE OR REPLACE FUNCTION public.attendance_official_holiday_name(_day date)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE
  WHEN _day=make_date(extract(year FROM _day)::integer,1,1) THEN 'Año Nuevo'
  WHEN _day=(date_trunc('month',_day)::date+(((8-extract(dow FROM date_trunc('month',_day)::date))::integer%7)*interval '1 day'))::date AND extract(month FROM _day)=2 THEN 'Constitución'
  WHEN _day=(date_trunc('month',_day)::date+((((8-extract(dow FROM date_trunc('month',_day)::date))::integer%7)+14)*interval '1 day'))::date AND extract(month FROM _day)=3 THEN 'Natalicio de Benito Juárez'
  WHEN _day=make_date(extract(year FROM _day)::integer,5,1) THEN 'Día del Trabajo'
  WHEN _day=make_date(extract(year FROM _day)::integer,9,16) THEN 'Independencia'
  WHEN _day=(date_trunc('month',_day)::date+((((8-extract(dow FROM date_trunc('month',_day)::date))::integer%7)+14)*interval '1 day'))::date AND extract(month FROM _day)=11 THEN 'Revolución'
  WHEN _day=make_date(extract(year FROM _day)::integer,12,25) THEN 'Navidad'
 END;
$$;
REVOKE ALL ON FUNCTION public.attendance_official_holiday_name(date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attendance_official_holiday_name(date) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.attendance_calendar_day_type(_company uuid,_day date,_shift uuid DEFAULT NULL)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE configured text; weekly_rest smallint;
BEGIN
 SELECT day_type INTO configured FROM attendance_calendar_days WHERE company_id=_company AND day=_day;
 IF configured IS NOT NULL THEN RETURN configured; END IF;
 IF attendance_official_holiday_name(_day) IS NOT NULL THEN RETURN 'official_holiday'; END IF;
 IF _shift IS NOT NULL THEN SELECT rest_weekday INTO weekly_rest FROM attendance_shifts WHERE id=_shift AND company_id=_company; END IF;
 IF weekly_rest=extract(dow FROM _day)::integer THEN RETURN 'mandatory_rest'; END IF;
 RETURN 'normal';
END;
$$;
REVOKE ALL ON FUNCTION public.attendance_calendar_day_type(uuid,date,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attendance_calendar_day_type(uuid,date,uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION attendance_private.event_workday(_at timestamptz,_shift public.attendance_shifts)
RETURNS date LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE d date:=(_at AT TIME ZONE 'America/Hermosillo')::date; local_time time:=(_at AT TIME ZONE 'America/Hermosillo')::time; schedule jsonb;
BEGIN
 IF _shift.id IS NULL THEN RETURN d; END IF;
 SELECT value INTO schedule FROM jsonb_array_elements(_shift.day_schedules) WHERE (value->>'day')::integer=extract(dow FROM d-1)::integer AND (value->>'end_time')::time<=(value->>'start_time')::time AND local_time<(value->>'end_time')::time LIMIT 1;
 IF schedule IS NOT NULL THEN RETURN d-1; END IF;
 IF jsonb_array_length(_shift.day_schedules)=0 AND extract(dow FROM d-1)::integer=ANY(_shift.working_days) AND _shift.end_time<=_shift.start_time AND local_time<_shift.end_time THEN RETURN d-1; END IF;
 RETURN d;
END;
$$;

CREATE OR REPLACE FUNCTION attendance_private.capture_event_context()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$
DECLARE e public.attendance_employees; s public.attendance_shifts;
BEGIN
 SELECT * INTO e FROM attendance_employees WHERE id=NEW.employee_id AND company_id=NEW.company_id;
 IF e.id IS NULL THEN RAISE EXCEPTION 'Empleado de otra empresa'; END IF;
 IF NEW.action NOT IN ('entry','break','return','exit','extra_exit','remote_start','remote_end','rest_start','rest_end') THEN RAISE EXCEPTION 'Acción no válida'; END IF;
 IF NEW.action LIKE 'remote_%' AND (NEW.latitude IS NULL OR NEW.longitude IS NULL OR NOT (NEW.latitude BETWEEN -90 AND 90) OR NOT (NEW.longitude BETWEEN -180 AND 180) OR NEW.gps_accuracy IS NULL OR NOT (NEW.gps_accuracy BETWEEN 0 AND 100000)) THEN RAISE EXCEPTION 'Remoto requiere coordenadas y precisión GPS válidas'; END IF;
 SELECT * INTO s FROM attendance_shifts WHERE id=e.shift_id AND company_id=e.company_id;
 NEW.employee_snapshot:=jsonb_build_object('name',e.name,'position',e.position,'department',e.department,'shift',CASE WHEN s.id IS NULL THEN NULL ELSE to_jsonb(s) END);
 NEW.day_type:=attendance_calendar_day_type(NEW.company_id,attendance_private.event_workday(NEW.occurred_at,s),e.shift_id);
 RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION attendance_private.shift_rest_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.rest_weekday IS NULL OR NEW.rest_weekday NOT BETWEEN 0 AND 6 THEN RAISE EXCEPTION 'Elige un día de descanso semanal válido'; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER attendance_shift_rest_guard BEFORE INSERT OR UPDATE OF rest_weekday ON public.attendance_shifts FOR EACH ROW EXECUTE FUNCTION attendance_private.shift_rest_guard();

CREATE OR REPLACE FUNCTION public.attendance_calendar_page(_company uuid,_from date,_to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF attendance_role(_company) NOT IN ('owner','executive_terminal') OR attendance_role(_company) IS NULL THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 IF _from IS NULL OR _to IS NULL OR _to<_from OR _to-_from>800 THEN RAISE EXCEPTION 'Elige un periodo válido'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('day',d,'day_type',attendance_calendar_day_type(_company,d),'name',coalesce(c.name,attendance_official_holiday_name(d)),'custom',c.id IS NOT NULL) ORDER BY d),'[]'::jsonb) FROM generate_series(_from,_to,interval '1 day') d LEFT JOIN attendance_calendar_days c ON c.company_id=_company AND c.day=d);
END;
$$;
REVOKE ALL ON FUNCTION public.attendance_calendar_page(uuid,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attendance_calendar_page(uuid,date,date) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.attendance_calendar_set(_company uuid,_day date,_day_type text,_name text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cleaned text:=nullif(left(trim(coalesce(_name,'')),120),'');
BEGIN
 IF attendance_role(_company) NOT IN ('owner','executive_terminal') OR attendance_role(_company) IS NULL THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 IF _day IS NULL THEN RAISE EXCEPTION 'Elige una fecha'; END IF;
 IF _day_type='normal' THEN DELETE FROM attendance_calendar_days WHERE company_id=_company AND day=_day;
 ELSE
  IF _day_type NOT IN ('official_holiday','mandatory_rest','unpaid_leave','custom_holiday','extraordinary_work') THEN RAISE EXCEPTION 'Tipo de día no válido'; END IF;
  IF _day_type='custom_holiday' AND cleaned IS NULL THEN RAISE EXCEPTION 'Escribe el nombre del festivo personalizado'; END IF;
  INSERT INTO attendance_calendar_days(company_id,day,day_type,name) VALUES(_company,_day,_day_type,cleaned)
  ON CONFLICT(company_id,day) DO UPDATE SET day_type=EXCLUDED.day_type,name=EXCLUDED.name,updated_at=now();
 END IF;
 UPDATE attendance_companies SET updated_at=now() WHERE id=_company;
 RETURN jsonb_build_object('ok',true,'day',_day,'day_type',attendance_calendar_day_type(_company,_day),'name',coalesce(cleaned,attendance_official_holiday_name(_day)));
END;
$$;
REVOKE ALL ON FUNCTION public.attendance_calendar_set(uuid,date,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attendance_calendar_set(uuid,date,text,text) TO authenticated,service_role;

DO $do$
DECLARE definition text; original text;
BEGIN
 definition:=pg_get_functiondef('attendance_private.dispatch(uuid,text,jsonb,uuid)'::regprocedure); original:=definition;
 definition:=replace(definition,'IF _operation IN (''save_shift'',''update_shift'') THEN PERFORM attendance_private.protocol_validate(_payload);','IF _operation IN (''save_shift'',''update_shift'') THEN PERFORM attendance_private.protocol_validate(_payload); IF coalesce((_payload->>''rest_weekday'')::integer,-1) NOT BETWEEN 0 AND 6 THEN RAISE EXCEPTION ''Elige el descanso semanal obligatorio''; END IF;');
 definition:=replace(definition,'weekly_limit_hours=coalesce((_payload->>''weekly_limit_hours'')::numeric,attendance_private.weekly_limit_cap((now() AT TIME ZONE ''America/Hermosillo'')::date)) WHERE id=','weekly_limit_hours=coalesce((_payload->>''weekly_limit_hours'')::numeric,attendance_private.weekly_limit_cap((now() AT TIME ZONE ''America/Hermosillo'')::date)),rest_weekday=(_payload->>''rest_weekday'')::integer WHERE id=');
 IF definition=original OR strpos(definition,'rest_weekday=(_payload->>''rest_weekday'')::integer')=0 THEN RAISE EXCEPTION 'No se pudo integrar el descanso semanal'; END IF;
 EXECUTE definition;
END;
$do$;

DO $$
BEGIN
 IF attendance_official_holiday_name('2026-02-02')<>'Constitución' OR attendance_official_holiday_name('2026-03-16')<>'Natalicio de Benito Juárez' OR attendance_official_holiday_name('2027-11-15')<>'Revolución' OR attendance_official_holiday_name('2026-12-11') IS NOT NULL THEN RAISE EXCEPTION 'Prueba de festivos falló'; END IF;
END;
$$;