ALTER TABLE public.attendance_companies ADD COLUMN holder_name text;

CREATE OR REPLACE FUNCTION public.attendance_company_validate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
 IF coalesce(length(trim(NEW.name)),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(NEW.holder_name)),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(NEW.rfc)),0) NOT BETWEEN 12 AND 13 OR coalesce(length(trim(NEW.address)),0) NOT BETWEEN 1 AND 500 THEN
  RAISE EXCEPTION 'Completa Nombre o Razón Social, Nombre del titular, RFC y Dirección';
 END IF;
 NEW.name:=trim(NEW.name);
 NEW.holder_name:=trim(NEW.holder_name);
 NEW.rfc:=upper(trim(NEW.rfc));
 NEW.address:=trim(NEW.address);
 NEW.updated_at:=now();
 RETURN NEW;
END
$function$;

DO $migration$
DECLARE body text; original text;
BEGIN
 body:=pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure); original:=body;
 body:=replace(body,$old$IF coalesce(length(trim(_payload->>'rfc')),0) NOT BETWEEN 12 AND 13 OR coalesce(length(trim(_payload->>'address')),0) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Completa RFC y Dirección'; END IF;$old$,$new$IF coalesce(length(trim(_payload->>'holder_name')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(_payload->>'rfc')),0) NOT BETWEEN 12 AND 13 OR coalesce(length(trim(_payload->>'address')),0) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Completa Nombre del titular, RFC y Dirección'; END IF;$new$);
 body:=replace(body,$old$INSERT INTO attendance_companies(owner_id,name,rfc,address) VALUES(me,trim(_payload->>'name'),upper(trim(_payload->>'rfc')),trim(_payload->>'address')) ON CONFLICT(owner_id) DO NOTHING;$old$,$new$INSERT INTO attendance_companies(owner_id,name,holder_name,rfc,address) VALUES(me,trim(_payload->>'name'),trim(_payload->>'holder_name'),upper(trim(_payload->>'rfc')),trim(_payload->>'address')) ON CONFLICT(owner_id) DO NOTHING;$new$);
 IF body=original OR strpos(body,'INSERT INTO attendance_companies(owner_id,name,holder_name,rfc,address)')=0 THEN RAISE EXCEPTION 'Company holder creation patch incomplete'; END IF;
 EXECUTE body;

 body:=pg_get_functiondef('attendance_private.dispatch(uuid,text,jsonb,uuid)'::regprocedure); original:=body;
 body:=replace(body,$old$UPDATE public.attendance_companies SET name=trim(_payload->>'name'),rfc=upper(trim(_payload->>'rfc')),address=trim(_payload->>'address') WHERE id=_company AND owner_id=auth.uid() RETURNING id INTO target;$old$,$new$UPDATE public.attendance_companies SET name=trim(_payload->>'name'),holder_name=trim(_payload->>'holder_name'),rfc=upper(trim(_payload->>'rfc')),address=trim(_payload->>'address') WHERE id=_company AND owner_id=auth.uid() RETURNING id INTO target;$new$);
 IF body=original OR strpos(body,'holder_name=trim(_payload')=0 THEN RAISE EXCEPTION 'Company holder editor patch incomplete'; END IF;
 EXECUTE body;
END $migration$;

CREATE OR REPLACE FUNCTION attendance_private.snapshot_full(_company uuid, _day date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE res jsonb;
BEGIN
 res:=attendance_private.attendance_snapshot(_company,_day);
 IF res->>'role'='guard_terminal' THEN RETURN res; END IF;
 res:=res||jsonb_build_object('company_address',(SELECT c.address FROM public.attendance_companies c WHERE c.id=_company));
 IF res->>'role'='supervisor' THEN RETURN res; END IF;
 RETURN res||CASE WHEN res->>'role'='owner' THEN jsonb_build_object('company_data',(SELECT jsonb_build_object('name',c.name,'holder_name',c.holder_name,'rfc',c.rfc,'address',c.address) FROM public.attendance_companies c WHERE c.id=_company AND c.owner_id=auth.uid())) ELSE '{}'::jsonb END||jsonb_build_object(
  'lots',(SELECT coalesce(jsonb_agg(to_jsonb(l)),'[]'::jsonb) FROM attendance_lots l WHERE company_id=_company),
  'last_events',(SELECT coalesce(jsonb_agg(to_jsonb(e)||jsonb_build_object('remote_active',(SELECT z.action='remote_start' FROM attendance_events z WHERE z.employee_id=e.employee_id AND z.action IN ('remote_start','remote_end','exit','extra_exit') ORDER BY z.occurred_at DESC LIMIT 1))),'[]'::jsonb) FROM (SELECT DISTINCT ON(employee_id) * FROM attendance_events WHERE company_id=_company ORDER BY employee_id,occurred_at DESC) e)
 );
END
$function$;