DROP POLICY "Managers view company calendar" ON public.attendance_calendar_days;
REVOKE SELECT ON public.attendance_calendar_days FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.attendance_calendar_day_type(uuid,date,uuid) FROM authenticated;

DROP FUNCTION public.attendance_calendar_page(uuid,date,date);
DROP FUNCTION public.attendance_calendar_set(uuid,date,text,text);

CREATE OR REPLACE FUNCTION attendance_private.calendar_page(_company uuid,_from date,_to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF attendance_role(_company) NOT IN ('owner','executive_terminal') OR attendance_role(_company) IS NULL THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 IF _from IS NULL OR _to IS NULL OR _to<_from OR _to-_from>800 THEN RAISE EXCEPTION 'Elige un periodo válido'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('day',d,'day_type',attendance_calendar_day_type(_company,d),'name',coalesce(c.name,attendance_official_holiday_name(d)),'custom',c.id IS NOT NULL) ORDER BY d),'[]'::jsonb) FROM generate_series(_from,_to,interval '1 day') d LEFT JOIN attendance_calendar_days c ON c.company_id=_company AND c.day=d);
END;
$$;

CREATE OR REPLACE FUNCTION attendance_private.calendar_set(_company uuid,_day date,_day_type text,_name text)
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

CREATE OR REPLACE FUNCTION public.attendance_calendar_page(_company uuid,_from date,_to date)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$ SELECT attendance_private.calendar_page(_company,_from,_to) $$;
CREATE OR REPLACE FUNCTION public.attendance_calendar_set(_company uuid,_day date,_day_type text,_name text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SET search_path=public AS $$ SELECT attendance_private.calendar_set(_company,_day,_day_type,_name) $$;
REVOKE ALL ON FUNCTION public.attendance_calendar_page(uuid,date,date) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.attendance_calendar_set(uuid,date,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attendance_calendar_page(uuid,date,date) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.attendance_calendar_set(uuid,date,text,text) TO authenticated,service_role;