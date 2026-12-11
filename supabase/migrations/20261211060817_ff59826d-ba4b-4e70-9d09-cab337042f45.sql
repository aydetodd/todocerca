CREATE OR REPLACE FUNCTION attendance_private.calendar_page(_company uuid, _from date, _to date)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
 IF attendance_role(_company) NOT IN ('owner','executive_terminal') OR attendance_role(_company) IS NULL THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 IF _from IS NULL OR _to IS NULL OR _to<_from OR _to-_from>800 THEN RAISE EXCEPTION 'Elige un periodo válido'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('day',g.d,'day_type',attendance_calendar_day_type(_company,g.d,NULL::uuid),'name',coalesce(c.name,attendance_official_holiday_name(g.d)),'custom',c.id IS NOT NULL) ORDER BY g.d),'[]'::jsonb)
   FROM (SELECT s::date AS d FROM generate_series(_from::timestamp,_to::timestamp,interval '1 day') s) g
   LEFT JOIN attendance_calendar_days c ON c.company_id=_company AND c.day=g.d);
END;
$function$;