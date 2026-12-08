CREATE TABLE public.attendance_presence_checks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid NOT NULL REFERENCES public.attendance_companies(id),
 employee_id uuid NOT NULL REFERENCES public.attendance_employees(id), shift_id uuid NOT NULL REFERENCES public.attendance_shifts(id),
 actor_id uuid NOT NULL, scheduled_at timestamptz NOT NULL, occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 employee_snapshot jsonb NOT NULL, terminal_snapshot jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(), updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(company_id,employee_id,shift_id,scheduled_at)
);
GRANT SELECT ON public.attendance_presence_checks TO authenticated;
GRANT ALL ON public.attendance_presence_checks TO service_role;
ALTER TABLE public.attendance_presence_checks ENABLE ROW LEVEL SECURITY;
CREATE POLICY presence_managers ON public.attendance_presence_checks FOR SELECT TO authenticated USING (NOT coalesce((auth.jwt()->>'is_anonymous')::boolean,false) AND public.attendance_role(company_id) IN ('owner','executive_terminal'));
CREATE INDEX attendance_presence_company_time ON public.attendance_presence_checks(company_id,scheduled_at,shift_id);
CREATE TRIGGER presence_immutable BEFORE UPDATE OR DELETE ON public.attendance_presence_checks FOR EACH ROW EXECUTE FUNCTION public.attendance_immutable();
CREATE TRIGGER presence_company_touch AFTER INSERT ON public.attendance_presence_checks FOR EACH ROW EXECUTE FUNCTION public.attendance_touch_company();

CREATE OR REPLACE FUNCTION attendance_private.validate_presence_times(_schedule jsonb) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE times jsonb:=coalesce(_schedule->'verification_times','[]'::jsonb); v text; start_m integer; end_m integer; m integer;
BEGIN
 IF jsonb_typeof(times) IS DISTINCT FROM 'array' OR jsonb_array_length(times)>48 THEN RAISE EXCEPTION 'Revisa las horas de verificación'; END IF;
 start_m:=extract(epoch FROM (_schedule->>'start_time')::time)::integer/60; end_m:=extract(epoch FROM (_schedule->>'end_time')::time)::integer/60; IF end_m<=start_m THEN end_m:=end_m+1440; END IF;
 FOR v IN SELECT jsonb_array_elements_text(times) LOOP
  IF v !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN RAISE EXCEPTION 'Hora de verificación inválida'; END IF;
  m:=extract(epoch FROM v::time)::integer/60; IF m<start_m AND end_m>1440 THEN m:=m+1440; END IF;
  IF m<start_m OR m>=end_m THEN RAISE EXCEPTION 'La verificación debe estar dentro del horario de trabajo'; END IF;
 END LOOP;
 IF (SELECT count(DISTINCT x) FROM jsonb_array_elements_text(times) x)<>jsonb_array_length(times) THEN RAISE EXCEPTION 'No repitas una hora de verificación'; END IF;
END $$;
REVOKE ALL ON FUNCTION attendance_private.validate_presence_times(jsonb) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION attendance_private.presence_rounds(_company uuid,_day date) RETURNS TABLE(shift_id uuid,shift_name text,scheduled_at timestamptz,ends_at timestamptz) LANGUAGE sql STABLE SET search_path=public AS $$
 WITH schedules AS (
 SELECT s.id,s.name,d::date AS workday,j.value AS schedule FROM public.attendance_shifts s CROSS JOIN generate_series(_day-1,_day,interval '1 day') d CROSS JOIN LATERAL jsonb_array_elements(s.day_schedules) j
 WHERE s.company_id=_company AND (j.value->>'day')::integer=extract(dow FROM d)::integer
 ), rounds AS (
 SELECT id,name, ((workday+v::time)+CASE WHEN (schedule->>'end_time')::time<=(schedule->>'start_time')::time AND v::time<(schedule->>'start_time')::time THEN interval '1 day' ELSE interval '0' END) AT TIME ZONE 'America/Hermosillo' AS at,
 ((workday+(schedule->>'end_time')::time)+CASE WHEN (schedule->>'end_time')::time<=(schedule->>'start_time')::time THEN interval '1 day' ELSE interval '0' END) AT TIME ZONE 'America/Hermosillo' AS ending
 FROM schedules CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(schedule->'verification_times','[]'::jsonb)) v
 ) SELECT id,name,at,ending FROM rounds WHERE at>=(_day::timestamp AT TIME ZONE 'America/Hermosillo') AND at<((_day+1)::timestamp AT TIME ZONE 'America/Hermosillo')
$$;
REVOKE ALL ON FUNCTION attendance_private.presence_rounds(uuid,date) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION attendance_private.presence_command(_company uuid,_operation text,_payload jsonb,_key uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE r text; old public.attendance_receipts; sh public.attendance_shifts; emp public.attendance_employees; member public.attendance_members; stamp timestamptz:=clock_timestamp(); planned timestamptz; ending timestamptz; res jsonb; item jsonb; merged jsonb; target uuid; prev text; rec public.attendance_presence_checks;
BEGIN
 IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 IF _payload IS NULL OR _key IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
 PERFORM 1 FROM public.attendance_companies WHERE id=_company FOR UPDATE; r:=public.attendance_role(_company);
 IF r IS NULL THEN RAISE EXCEPTION 'Acceso revocado' USING ERRCODE='42501'; END IF;
 IF (_operation='save_presence_times' AND r NOT IN ('owner','executive_terminal')) OR (_operation='verify_presence' AND r<>'guard_terminal') THEN RAISE EXCEPTION 'Sin permiso para esta revisión' USING ERRCODE='42501'; END IF;
 SELECT * INTO old FROM public.attendance_receipts WHERE actor_id=auth.uid() AND operation_key=_key;
 IF FOUND THEN IF old.company_id<>_company OR old.operation<>_operation OR old.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF; RETURN old.result; END IF;
 SELECT * INTO sh FROM public.attendance_shifts WHERE id=(_payload->>'shift_id')::uuid AND company_id=_company FOR UPDATE;
 IF sh.id IS NULL THEN RAISE EXCEPTION 'Turno de otra empresa o no disponible'; END IF;
 IF _operation='save_presence_times' THEN
  IF jsonb_typeof(_payload->'days') IS DISTINCT FROM 'array' OR jsonb_array_length(_payload->'days')<>jsonb_array_length(sh.day_schedules) THEN RAISE EXCEPTION 'Configura cada día encendido del turno'; END IF;
  IF (SELECT count(DISTINCT (x->>'day')::integer) FROM jsonb_array_elements(_payload->'days') x)<>jsonb_array_length(sh.day_schedules) THEN RAISE EXCEPTION 'No repitas días'; END IF;
  merged:='[]'::jsonb;
  FOR item IN SELECT value FROM jsonb_array_elements(sh.day_schedules) LOOP
   SELECT x->'verification_times' INTO res FROM jsonb_array_elements(_payload->'days') x WHERE (x->>'day')::integer=(item->>'day')::integer;
   IF res IS NULL THEN RAISE EXCEPTION 'Faltan las revisiones de un día'; END IF;
   item:=item||jsonb_build_object('verification_times',res); PERFORM attendance_private.validate_presence_times(item); merged:=merged||jsonb_build_array(item);
  END LOOP;
  UPDATE public.attendance_shifts SET day_schedules=merged,updated_at=stamp WHERE id=sh.id;
  UPDATE public.attendance_companies SET updated_at=stamp WHERE id=_company;
  res:=jsonb_build_object('ok',true,'id',sh.id);
 ELSIF _operation='verify_presence' THEN
  IF coalesce(_payload->>'qr','') !~ '^[0-9]{16}$' THEN RAISE EXCEPTION 'Escanea un gafete de asistencia'; END IF;
  planned:=(_payload->>'scheduled_at')::timestamptz;
  SELECT ends_at INTO ending FROM attendance_private.presence_rounds(_company,(planned AT TIME ZONE 'America/Hermosillo')::date) WHERE shift_id=sh.id AND scheduled_at=planned;
  IF ending IS NULL OR stamp<planned OR stamp>=ending THEN RAISE EXCEPTION 'Esta revisión aún no inicia o ya terminó el turno'; END IF;
  SELECT e.* INTO emp FROM public.attendance_employees e JOIN public.attendance_slots s ON s.id=e.slot_id AND s.company_id=_company WHERE e.company_id=_company AND e.status='active' AND e.enabled AND s.enabled AND s.card_number=_payload->>'qr' FOR UPDATE OF e;
  IF emp.id IS NULL THEN RAISE EXCEPTION 'Gafete apagado, no activo o de otra empresa'; END IF;
  IF emp.shift_id IS DISTINCT FROM sh.id THEN RAISE EXCEPTION 'El empleado tiene otro turno'; END IF;
  SELECT * INTO member FROM public.attendance_members WHERE company_id=_company AND user_id=auth.uid() AND role='guard_terminal' AND status='active' AND enabled;
  IF member.id IS NULL THEN RAISE EXCEPTION 'Terminal desactivada' USING ERRCODE='42501'; END IF;
  IF member.geofence_lat IS NOT NULL THEN
   IF member.last_position_at IS NULL OR member.last_position_at<stamp-interval '2 minutes' OR member.last_lat IS NULL OR member.last_lng IS NULL THEN RAISE EXCEPTION 'La terminal no tiene ubicación reciente. Activa el GPS.'; END IF;
   IF public.attendance_distance_m(member.geofence_lat,member.geofence_lng,member.last_lat,member.last_lng)>member.geofence_radius_m THEN RAISE EXCEPTION 'Terminal fuera de la geocerca. No se registró.'; END IF;
  END IF;
  INSERT INTO public.attendance_presence_checks(company_id,employee_id,shift_id,actor_id,scheduled_at,occurred_at,employee_snapshot,terminal_snapshot)
  VALUES(_company,emp.id,sh.id,auth.uid(),planned,stamp,jsonb_build_object('name',emp.name,'department',emp.department,'position',emp.position,'shift_name',sh.name),jsonb_build_object('member_id',member.id,'latitude',member.last_lat,'longitude',member.last_lng,'radius_m',member.geofence_radius_m)) ON CONFLICT(company_id,employee_id,shift_id,scheduled_at) DO NOTHING RETURNING * INTO rec;
  IF rec.id IS NULL THEN SELECT * INTO rec FROM public.attendance_presence_checks WHERE company_id=_company AND employee_id=emp.id AND shift_id=sh.id AND scheduled_at=planned; END IF;
  res:=jsonb_build_object('ok',true,'name',rec.employee_snapshot->>'name','action','presence','occurred_at',rec.occurred_at,'scheduled_at',rec.scheduled_at,'suggestion','');
 ELSE RAISE EXCEPTION 'Revisión inválida'; END IF;
 SELECT hash INTO prev FROM public.attendance_audit WHERE company_id=_company ORDER BY created_at DESC,id DESC LIMIT 1;
 INSERT INTO public.attendance_audit(company_id,actor_id,operation,payload,previous_hash,hash,created_at) VALUES(_company,auth.uid(),_operation,_payload,prev,encode(digest(coalesce(prev,'')||_company::text||auth.uid()::text||_operation||_payload::text||stamp::text,'sha256'),'hex'),stamp);
 INSERT INTO public.attendance_receipts(company_id,actor_id,operation_key,operation,payload,result) VALUES(_company,auth.uid(),_key,_operation,_payload,res); RETURN res;
END $$;
REVOKE ALL ON FUNCTION attendance_private.presence_command(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;

DO $patch$
DECLARE def text:=pg_get_functiondef('attendance_private.dispatch(uuid,text,jsonb,uuid)'::regprocedure); needle text;
BEGIN
 needle:='IF _operation NOT IN (''update_employee'',''save_lot'') THEN';
 IF position(needle IN def)=0 THEN RAISE EXCEPTION 'Dispatcher no coincide'; END IF;
 def:=replace(def,needle,'IF _operation IN (''verify_presence'',''save_presence_times'') THEN RETURN attendance_private.presence_command(_company,_operation,_payload,_key); END IF;'||chr(10)||needle);
 needle:='day_number:=(item->>''day'')::integer;';
 IF position(needle IN def)=0 THEN RAISE EXCEPTION 'Validación de turno no coincide'; END IF;
 def:=replace(def,needle,needle||chr(10)||'PERFORM attendance_private.validate_presence_times(item);');
 EXECUTE def;
END $patch$;

CREATE OR REPLACE FUNCTION attendance_private.presence_snapshot(_company uuid,_day date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE r text:=public.attendance_role(_company); rounds jsonb;
BEGIN
 IF r IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) OR r NOT IN ('owner','executive_terminal','guard_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF _day IS NULL THEN RAISE EXCEPTION 'Elige una fecha'; END IF;
 WITH all_rounds AS (
  SELECT * FROM attendance_private.presence_rounds(_company,_day)
  UNION
  SELECT DISTINCT c.shift_id,c.employee_snapshot->>'shift_name',c.scheduled_at,c.scheduled_at FROM public.attendance_presence_checks c WHERE c.company_id=_company AND c.scheduled_at>=(_day::timestamp AT TIME ZONE 'America/Hermosillo') AND c.scheduled_at<((_day+1)::timestamp AT TIME ZONE 'America/Hermosillo') AND NOT EXISTS(SELECT 1 FROM attendance_private.presence_rounds(_company,_day) p WHERE p.shift_id=c.shift_id AND p.scheduled_at=c.scheduled_at)
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('shift_id',p.shift_id,'shift_name',p.shift_name,'scheduled_at',p.scheduled_at,'ends_at',p.ends_at,'verified',(SELECT count(*) FROM public.attendance_presence_checks c WHERE c.company_id=_company AND c.shift_id=p.shift_id AND c.scheduled_at=p.scheduled_at),'expected',CASE WHEN r='guard_terminal' THEN NULL ELSE (SELECT count(*) FROM public.attendance_employees e WHERE e.company_id=_company AND e.shift_id=p.shift_id AND e.status='active' AND e.enabled) END) ORDER BY p.scheduled_at,p.shift_name),'[]'::jsonb) INTO rounds FROM all_rounds p;
 RETURN jsonb_build_object('now',now(),'rounds',rounds);
END $$;
REVOKE ALL ON FUNCTION attendance_private.presence_snapshot(uuid,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION attendance_private.presence_snapshot(uuid,date) TO authenticated;
CREATE OR REPLACE FUNCTION public.attendance_presence_snapshot(_company uuid,_day date) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT attendance_private.presence_snapshot(_company,_day) $$;
REVOKE ALL ON FUNCTION public.attendance_presence_snapshot(uuid,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attendance_presence_snapshot(uuid,date) TO authenticated;

CREATE OR REPLACE FUNCTION attendance_private.presence_page(_company uuid,_shift uuid,_scheduled timestamptz,_page integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF public.attendance_role(_company) IS NULL OR public.attendance_role(_company) NOT IN ('owner','executive_terminal') OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF _page IS NULL OR _page<1 OR _page>1000 THEN RAISE EXCEPTION 'Página inválida'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.attendance_shifts WHERE company_id=_company AND id=_shift) THEN RAISE EXCEPTION 'Turno de otra empresa'; END IF;
 WITH participants AS (
 SELECT e.id,coalesce(c.employee_snapshot->>'name',e.name) AS name,coalesce(c.employee_snapshot->>'department',e.department) AS department,c.occurred_at
 FROM public.attendance_employees e LEFT JOIN public.attendance_presence_checks c ON c.company_id=_company AND c.employee_id=e.id AND c.shift_id=_shift AND c.scheduled_at=_scheduled
 WHERE e.company_id=_company AND ((e.shift_id=_shift AND e.status='active' AND e.enabled AND e.created_at<=_scheduled) OR c.id IS NOT NULL)
 ), paged AS (SELECT * FROM participants ORDER BY name,id LIMIT 90 OFFSET ((_page-1)*89))
 SELECT jsonb_build_object('rows',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (SELECT * FROM paged LIMIT 89) x),'has_more',(SELECT count(*)>89 FROM paged)) INTO result; RETURN result;
END $$;
REVOKE ALL ON FUNCTION attendance_private.presence_page(uuid,uuid,timestamptz,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION attendance_private.presence_page(uuid,uuid,timestamptz,integer) TO authenticated;
CREATE OR REPLACE FUNCTION public.attendance_presence_page(_company uuid,_shift uuid,_scheduled timestamptz,_page integer DEFAULT 1) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT attendance_private.presence_page(_company,_shift,_scheduled,_page) $$;
REVOKE ALL ON FUNCTION public.attendance_presence_page(uuid,uuid,timestamptz,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attendance_presence_page(uuid,uuid,timestamptz,integer) TO authenticated;