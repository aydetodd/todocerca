ALTER TABLE public.attendance_shifts ADD COLUMN day_schedules jsonb NOT NULL DEFAULT '[]'::jsonb;

UPDATE public.attendance_shifts s
SET day_schedules = COALESCE((
  SELECT jsonb_agg(jsonb_build_object(
    'day', d,
    'start_time', s.start_time::text,
    'end_time', s.end_time::text,
    'break_start', s.break_start::text,
    'break_end', s.break_end::text
  ) ORDER BY d)
  FROM unnest(s.working_days) AS d
), '[]'::jsonb)
WHERE day_schedules = '[]'::jsonb;

DO $$
DECLARE body text; original text;
BEGIN
  body := pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure);
  original := body;
  body := replace(body,
    'IF coalesce((_payload->>''automatic_break'')::boolean,false) AND (_payload->>''break_start'' IS NULL OR _payload->>''break_end'' IS NULL OR _payload->>''break_start''=_payload->>''break_end'') THEN RAISE EXCEPTION ''Completa el descanso automático''; END IF;',
    'IF coalesce((_payload->>''automatic_break'')::boolean,false) AND jsonb_typeof(_payload->''day_schedules'')<>''array'' AND (_payload->>''break_start'' IS NULL OR _payload->>''break_end'' IS NULL OR _payload->>''break_start''=_payload->>''break_end'') THEN RAISE EXCEPTION ''Completa el descanso automático''; END IF;'
  );
  IF body = original THEN RAISE EXCEPTION 'No se encontró la validación anterior del descanso'; END IF;
  EXECUTE body;
END $$;

CREATE OR REPLACE FUNCTION attendance_private.dispatch(_company uuid, _operation text, _payload jsonb, _key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE r text; target uuid; res jsonb; old public.attendance_receipts; prev text; stamp timestamptz:=clock_timestamp(); normalized_rfc text; item jsonb; day_number integer;
BEGIN
 IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 IF _operation NOT IN ('update_employee','save_lot') THEN
  IF _operation='scan' AND nullif(_payload->>'lot','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM attendance_lots WHERE company_id=_company AND name=_payload->>'lot') THEN RAISE EXCEPTION 'Lote no registrado'; END IF;
  IF _operation='save_shift' THEN
   IF jsonb_typeof(_payload->'working_days')<>'array' OR jsonb_array_length(_payload->'working_days')=0 OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(_payload->'working_days') d WHERE d::integer NOT BETWEEN 0 AND 6) OR (SELECT count(DISTINCT d::integer) FROM jsonb_array_elements_text(_payload->'working_days') d)<>jsonb_array_length(_payload->'working_days') THEN RAISE EXCEPTION 'Selecciona los días laborables'; END IF;
   IF jsonb_typeof(_payload->'day_schedules')<>'array' OR jsonb_array_length(_payload->'day_schedules')<>jsonb_array_length(_payload->'working_days') THEN RAISE EXCEPTION 'Completa el horario de cada día encendido'; END IF;
   FOR item IN SELECT value FROM jsonb_array_elements(_payload->'day_schedules') AS values(value) LOOP
    day_number:=(item->>'day')::integer;
    IF day_number NOT BETWEEN 0 AND 6 OR NOT (day_number=ANY(ARRAY(SELECT d::integer FROM jsonb_array_elements_text(_payload->'working_days') d))) THEN RAISE EXCEPTION 'El horario no coincide con los días encendidos'; END IF;
    IF coalesce(item->>'start_time','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' OR coalesce(item->>'end_time','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' THEN RAISE EXCEPTION 'Completa entrada y salida del día %', day_number; END IF;
    IF item->>'start_time'=item->>'end_time' THEN RAISE EXCEPTION 'Entrada y salida no pueden ser iguales en el día %', day_number; END IF;
    IF (nullif(item->>'break_start','') IS NULL)<>(nullif(item->>'break_end','') IS NULL) THEN RAISE EXCEPTION 'Completa inicio y fin del descanso en el día %', day_number; END IF;
    IF nullif(item->>'break_start','') IS NOT NULL AND (coalesce(item->>'break_start','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' OR coalesce(item->>'break_end','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' OR item->>'break_start'=item->>'break_end') THEN RAISE EXCEPTION 'Revisa el descanso del día %', day_number; END IF;
   END LOOP;
   IF (SELECT count(DISTINCT (value->>'day')::integer) FROM jsonb_array_elements(_payload->'day_schedules'))<>jsonb_array_length(_payload->'working_days') THEN RAISE EXCEPTION 'Cada día encendido necesita un solo horario'; END IF;
   res:=attendance_private.attendance_command(_company,_operation,_payload,_key);
   UPDATE public.attendance_shifts SET working_days=ARRAY(SELECT d::integer FROM jsonb_array_elements_text(_payload->'working_days') d),day_schedules=_payload->'day_schedules' WHERE id=(res->>'id')::uuid AND company_id=_company;
   RETURN res;
  END IF;
  RETURN attendance_private.attendance_command(_company,_operation,_payload,_key);
 END IF;
 PERFORM 1 FROM attendance_companies WHERE id=_company FOR UPDATE; r:=attendance_role(_company);
 IF r IS NULL OR r NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 SELECT * INTO old FROM attendance_receipts WHERE actor_id=auth.uid() AND operation_key=_key;
 IF FOUND THEN IF old.company_id<>_company OR old.operation<>_operation OR old.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF; RETURN old.result; END IF;
 IF _operation='save_lot' THEN
  IF coalesce(length(trim(_payload->>'name')),0) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Escribe el nombre del lote'; END IF;
  INSERT INTO attendance_lots(company_id,name) VALUES(_company,trim(_payload->>'name')) RETURNING id INTO target; res:=jsonb_build_object('id',target);
 ELSE
  IF coalesce(length(trim(_payload->>'name')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(_payload->>'position')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(_payload->>'department'),0)>100 THEN RAISE EXCEPTION 'Completa nombre y puesto'; END IF;
  normalized_rfc:=upper(trim(_payload->>'rfc'));
  IF normalized_rfc IS NULL OR normalized_rfc !~ '^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$' THEN RAISE EXCEPTION 'Ingresa un RFC válido de 12 o 13 caracteres'; END IF;
  IF nullif(_payload->>'shift_id','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=(_payload->>'shift_id')::uuid AND company_id=_company) THEN RAISE EXCEPTION 'Turno de otra empresa'; END IF;
  UPDATE attendance_employees SET name=trim(_payload->>'name'),rfc=normalized_rfc,position=trim(_payload->>'position'),department=coalesce(_payload->>'department',''),shift_id=nullif(_payload->>'shift_id','')::uuid WHERE id=(_payload->>'id')::uuid AND company_id=_company AND status IN ('active','pending_activation') RETURNING id INTO target;
  IF target IS NULL THEN RAISE EXCEPTION 'Empleado no disponible'; END IF; res:=jsonb_build_object('id',target,'ok',true);
 END IF;
 SELECT hash INTO prev FROM attendance_audit WHERE company_id=_company ORDER BY created_at DESC,id DESC LIMIT 1;
 INSERT INTO attendance_audit(company_id,actor_id,operation,payload,previous_hash,hash,created_at) VALUES(_company,auth.uid(),_operation,_payload,prev,encode(digest(coalesce(prev,'')||_company::text||auth.uid()::text||_operation||_payload::text||stamp::text,'sha256'),'hex'),stamp);
 INSERT INTO attendance_receipts(company_id,actor_id,operation_key,operation,payload,result) VALUES(_company,auth.uid(),_key,_operation,_payload,res);RETURN res;
END $function$;

CREATE OR REPLACE FUNCTION public.attendance_refresh_notices() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s record; phase record; recipient uuid; schedule jsonb; today date:=(now() AT TIME ZONE 'America/Hermosillo')::date; local_time time:=(now() AT TIME ZONE 'America/Hermosillo')::time;
BEGIN
 IF auth.uid() IS NULL THEN RETURN; END IF;
 FOR s IN SELECT sh.*,co.owner_id FROM public.attendance_shifts sh JOIN public.attendance_companies co ON co.id=sh.company_id WHERE public.attendance_role(sh.company_id) IN ('owner','executive_terminal','guard_terminal') LOOP
  IF NOT (extract(dow FROM today)::int=ANY(s.working_days)) THEN CONTINUE; END IF;
  SELECT value INTO schedule FROM jsonb_array_elements(s.day_schedules) WHERE (value->>'day')::integer=extract(dow FROM today)::int LIMIT 1;
  IF schedule IS NULL THEN schedule:=jsonb_build_object('start_time',s.start_time::text,'end_time',s.end_time::text,'break_start',s.break_start::text,'break_end',s.break_end::text); END IF;
  FOR phase IN SELECT * FROM (VALUES ('break_start',nullif(schedule->>'break_start','')::time,'Descanso programado'),('break_end',nullif(schedule->>'break_end','')::time,'Fin del descanso programado'),('exit',(schedule->>'end_time')::time,'Cierre de turno disponible')) AS phases(kind,due,label) LOOP
   IF phase.due IS NULL OR local_time<phase.due OR (phase.kind IN ('break_start','break_end') AND NOT s.automatic_break) THEN CONTINUE; END IF;
   FOR recipient IN SELECT s.owner_id UNION SELECT user_id FROM public.attendance_members WHERE company_id=s.company_id AND role='executive_terminal' AND status='active' LOOP
    INSERT INTO public.messages(sender_id,receiver_id,message,source_company_id,notice_key) VALUES('00000000-0000-0000-0000-000000000001',recipient,phase.label||' · '||s.name||' · '||today::text||E'\nEste aviso de horario no confirma presencia ni regreso. Consulta las marcas y el reporte en TodoCerca.\nhttps://todocerca.mx/asistencia',s.company_id,'attendance-schedule:'||s.id::text||':'||today::text||':'||phase.kind) ON CONFLICT(receiver_id,notice_key) WHERE notice_key IS NOT NULL DO NOTHING;
   END LOOP;
  END LOOP;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.attendance_refresh_notices() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.attendance_refresh_notices() TO authenticated;