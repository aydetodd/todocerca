ALTER TABLE public.attendance_companies
  ADD COLUMN min_exit_after_entry_minutes smallint NOT NULL DEFAULT 15,
  ADD CONSTRAINT attendance_company_min_exit_after_entry CHECK (min_exit_after_entry_minutes BETWEEN 0 AND 120);

CREATE OR REPLACE FUNCTION attendance_private.exit_time_fence_error(
  _entry_at timestamptz,
  _exit_at timestamptz,
  _wait_minutes integer
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path=public
AS $function$
DECLARE available_at timestamptz; remaining_minutes integer;
BEGIN
  IF _entry_at IS NULL OR _exit_at IS NULL OR _wait_minutes IS NULL OR _wait_minutes<=0 THEN RETURN NULL; END IF;
  available_at:=_entry_at+make_interval(mins=>_wait_minutes);
  IF _exit_at>=available_at THEN RETURN NULL; END IF;
  remaining_minutes:=greatest(1,ceil(extract(epoch FROM (available_at-_exit_at))/60)::integer);
  RETURN format(
    'No puedes checar Salida todavía. Entraste a las %s. Podrás checarla desde las %s; faltan %s min. No se registró la Salida.',
    to_char(_entry_at AT TIME ZONE 'America/Hermosillo','HH24:MI'),
    to_char(available_at AT TIME ZONE 'America/Hermosillo','HH24:MI'),
    remaining_minutes
  );
END
$function$;
REVOKE ALL ON FUNCTION attendance_private.exit_time_fence_error(timestamptz,timestamptz,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.exit_time_fence_error(timestamptz,timestamptz,integer) TO service_role;

CREATE OR REPLACE FUNCTION public.attendance_events_time_fence_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $function$
DECLARE entry_event public.attendance_events; wait_minutes integer; message text;
BEGIN
  IF NEW.action<>'exit' THEN RETURN NEW; END IF;
  SELECT c.min_exit_after_entry_minutes INTO wait_minutes FROM public.attendance_companies c WHERE c.id=NEW.company_id;
  SELECT e.* INTO entry_event
  FROM public.attendance_events e
  WHERE e.company_id=NEW.company_id
    AND e.employee_id=NEW.employee_id
    AND e.action='entry'
    AND e.occurred_at>=coalesce((
      SELECT max(closed.occurred_at) FROM public.attendance_events closed
      WHERE closed.company_id=NEW.company_id
        AND closed.employee_id=NEW.employee_id
        AND closed.action IN ('exit','extra_exit','remote_end')
    ),'-infinity'::timestamptz)
  ORDER BY e.occurred_at DESC
  LIMIT 1
  FOR UPDATE;
  message:=attendance_private.exit_time_fence_error(entry_event.occurred_at,NEW.occurred_at,wait_minutes);
  IF message IS NOT NULL THEN RAISE EXCEPTION '%',message USING ERRCODE='P0001'; END IF;
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION public.attendance_events_time_fence_guard() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_events_time_fence_guard() TO service_role;

CREATE TRIGGER aab_time_fence
BEFORE INSERT ON public.attendance_events
FOR EACH ROW EXECUTE FUNCTION public.attendance_events_time_fence_guard();

CREATE OR REPLACE FUNCTION attendance_private.snapshot_without_tests(_company uuid,_day date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path=public
AS $function$
DECLARE res jsonb;
BEGIN
  res:=attendance_private.attendance_snapshot(_company,_day);
  IF res->>'role' IN ('owner','executive_terminal') THEN
    res:=res||jsonb_build_object(
      'capacity',(SELECT count(*) FROM attendance_slots s WHERE s.company_id=_company AND attendance_private.slot_available_for_use(s.id)),
      'available_slots',(SELECT count(*) FROM attendance_slots s WHERE s.company_id=_company AND attendance_private.slot_available_for_use(s.id) AND NOT EXISTS(SELECT 1 FROM attendance_employees e WHERE e.slot_id=s.id AND e.status IN ('active','pending_activation')))
    );
  END IF;
  IF res->>'role'='guard_terminal' THEN RETURN res; END IF;
  res:=res||jsonb_build_object(
    'company_address',(SELECT c.address FROM public.attendance_companies c WHERE c.id=_company),
    'company_policy',(SELECT jsonb_build_object(
      'entry_grace_minutes',c.entry_grace_minutes,
      'break_grace_minutes',c.break_grace_minutes,
      'return_grace_minutes',c.return_grace_minutes,
      'exit_grace_minutes',c.exit_grace_minutes,
      'min_exit_after_entry_minutes',c.min_exit_after_entry_minutes,
      'weekly_double_overtime_limit_minutes',c.weekly_double_overtime_limit_minutes,
      'overtime_double_factor',c.overtime_double_factor,
      'overtime_triple_factor',c.overtime_triple_factor
    ) FROM public.attendance_companies c WHERE c.id=_company)
  );
  res:=res||attendance_private.time_bank_snapshot(_company,_day);
  IF res->>'role'='supervisor' THEN RETURN res; END IF;
  RETURN res||CASE WHEN res->>'role'='owner' THEN jsonb_build_object(
    'company_data',(SELECT jsonb_build_object('name',c.name,'holder_name',c.holder_name,'rfc',c.rfc,'address',c.address) FROM public.attendance_companies c WHERE c.id=_company AND c.owner_id=auth.uid())
  ) ELSE '{}'::jsonb END||jsonb_build_object(
    'lots',(SELECT coalesce(jsonb_agg(to_jsonb(l)),'[]'::jsonb) FROM attendance_lots l WHERE company_id=_company),
    'last_events',(SELECT coalesce(jsonb_agg(to_jsonb(e)||jsonb_build_object('remote_active',(SELECT z.action='remote_start' FROM attendance_events z WHERE z.employee_id=e.employee_id AND z.action IN ('remote_start','remote_end','exit','extra_exit') ORDER BY z.occurred_at DESC LIMIT 1))),'[]'::jsonb) FROM (SELECT DISTINCT ON(employee_id) * FROM attendance_events WHERE company_id=_company ORDER BY employee_id,occurred_at DESC) e)
  );
END
$function$;

CREATE OR REPLACE FUNCTION attendance_private.dispatch(_company uuid,_operation text,_payload jsonb,_key uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public,extensions
AS $function$
DECLARE res jsonb; current_shift public.attendance_shifts; current_company public.attendance_companies; use_global boolean; old public.attendance_receipts; role text; field text; minutes integer; policies jsonb:='{}'::jsonb; previous_hash text; stamp timestamptz:=clock_timestamp(); first_limit integer; first_factor numeric; excess_factor numeric;
BEGIN
  IF _operation='save_grace_policy' THEN
    IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
    IF _payload IS NULL OR _key IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
    SELECT * INTO current_company FROM public.attendance_companies WHERE id=_company FOR UPDATE;
    role:=public.attendance_role(_company);
    IF current_company.id IS NULL OR role IS NULL OR role NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
    SELECT * INTO old FROM public.attendance_receipts WHERE actor_id=auth.uid() AND operation_key=_key;
    IF FOUND THEN
      IF old.company_id<>_company OR old.operation<>_operation OR old.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF;
      RETURN old.result;
    END IF;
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
    minutes:=coalesce((_payload->>'min_exit_after_entry_minutes')::integer,current_company.min_exit_after_entry_minutes);
    IF minutes<0 OR minutes>120 THEN RAISE EXCEPTION 'El tiempo mínimo entre Entrada y Salida debe estar entre 0 y 120 minutos'; END IF;
    policies:=policies||jsonb_build_object(
      'weekly_double_overtime_limit_minutes',first_limit,
      'overtime_double_factor',first_factor,
      'overtime_triple_factor',excess_factor,
      'min_exit_after_entry_minutes',minutes
    );
    UPDATE public.attendance_companies SET
      entry_grace_minutes=(policies->>'entry_grace_minutes')::smallint,
      break_grace_minutes=(policies->>'break_grace_minutes')::smallint,
      return_grace_minutes=(policies->>'return_grace_minutes')::smallint,
      exit_grace_minutes=(policies->>'exit_grace_minutes')::smallint,
      weekly_double_overtime_limit_minutes=first_limit,
      overtime_double_factor=first_factor,
      overtime_triple_factor=excess_factor,
      min_exit_after_entry_minutes=minutes,
      updated_at=stamp
    WHERE id=_company;
    res:=jsonb_build_object('ok',true)||policies;
    SELECT hash INTO previous_hash FROM public.attendance_audit WHERE company_id=_company ORDER BY created_at DESC,id DESC LIMIT 1;
    INSERT INTO public.attendance_audit(company_id,actor_id,operation,payload,previous_hash,hash,created_at)
    VALUES(_company,auth.uid(),_operation,_payload,previous_hash,encode(digest(coalesce(previous_hash,'')||_company::text||auth.uid()::text||_operation||_payload::text||stamp::text,'sha256'),'hex'),stamp);
    INSERT INTO public.attendance_receipts(company_id,actor_id,operation_key,operation,payload,result)
    VALUES(_company,auth.uid(),_key,_operation,_payload,res);
    RETURN res;
  END IF;
  IF _operation NOT IN ('save_shift','update_shift') THEN RETURN attendance_private.dispatch_without_global_policies(_company,_operation,_payload,_key); END IF;
  IF _operation='update_shift' THEN SELECT * INTO current_shift FROM public.attendance_shifts WHERE id=nullif(_payload->>'id','')::uuid AND company_id=_company; END IF;
  use_global:=coalesce((_payload->>'use_company_grace_policy')::boolean,current_shift.use_company_grace_policy,true);
  res:=attendance_private.dispatch_without_global_policies(_company,_operation,_payload,_key);
  UPDATE public.attendance_shifts SET use_company_grace_policy=use_global,updated_at=clock_timestamp() WHERE id=(res->>'id')::uuid AND company_id=_company;
  IF NOT FOUND THEN RAISE EXCEPTION 'Turno no disponible'; END IF;
  RETURN res;
END
$function$;
REVOKE ALL ON FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) TO authenticated,service_role;

DO $test$
DECLARE early_message text;
BEGIN
  early_message:=attendance_private.exit_time_fence_error('2026-12-13 08:30:00-07'::timestamptz,'2026-12-13 08:30:00-07'::timestamptz,15);
  IF early_message IS NULL OR early_message NOT LIKE '%08:30%' OR early_message NOT LIKE '%08:45%' OR early_message NOT LIKE '%15 min%' THEN RAISE EXCEPTION 'La tempocerca no explicó el ejemplo 08:30 a 08:45'; END IF;
  IF attendance_private.exit_time_fence_error('2026-12-13 08:30:00-07'::timestamptz,'2026-12-13 08:44:59-07'::timestamptz,15) IS NULL THEN RAISE EXCEPTION 'La tempocerca permitió una Salida antes de tiempo'; END IF;
  IF attendance_private.exit_time_fence_error('2026-12-13 08:30:00-07'::timestamptz,'2026-12-13 08:45:00-07'::timestamptz,15) IS NOT NULL THEN RAISE EXCEPTION 'La tempocerca bloqueó la Salida exactamente permitida'; END IF;
  IF attendance_private.exit_time_fence_error('2026-12-13 08:30:00-07'::timestamptz,'2026-12-13 08:30:00-07'::timestamptz,0) IS NOT NULL THEN RAISE EXCEPTION 'Cero minutos no desactivó la tempocerca'; END IF;
END
$test$;