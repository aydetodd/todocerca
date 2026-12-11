CREATE OR REPLACE FUNCTION attendance_private.scan_sequence_error(requested text, last_action text, already_recorded boolean DEFAULT false)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN (already_recorded AND requested IN ('entry','break','return','exit')) OR requested=last_action THEN
      CASE requested
        WHEN 'entry' THEN 'La entrada ya estaba registrada. No se repitió.'
        WHEN 'break' THEN 'El descanso ya estaba registrado. No se repitió.'
        WHEN 'return' THEN 'El regreso ya estaba registrado. No se repitió.'
        WHEN 'exit' THEN 'La salida ya estaba registrada. No se repitió.'
        WHEN 'rest_start' THEN 'El inicio de reposo ya estaba registrado. No se repitió.'
        WHEN 'rest_end' THEN 'El fin de reposo ya estaba registrado. No se repitió.'
      END
    WHEN requested='entry' AND last_action IS NOT NULL AND last_action NOT IN ('exit','extra_exit','remote_end') THEN 'La entrada ya estaba registrada. No se repitió.'
    WHEN requested='exit' AND last_action IS NULL THEN 'Primero registra Entrada.'
    WHEN requested='exit' AND last_action IN ('exit','extra_exit','remote_end') THEN 'La salida ya estaba registrada. No se repitió.'
    WHEN requested='break' AND (last_action IS NULL OR last_action IN ('exit','extra_exit','remote_end')) THEN 'Primero registra Entrada.'
    WHEN requested='break' AND last_action='return' THEN 'El descanso ya estaba registrado. No se repitió.'
    ELSE NULL
  END;
$$;

REVOKE ALL ON FUNCTION attendance_private.scan_sequence_error(text,text,boolean) FROM PUBLIC, anon, authenticated;

DO $$
DECLARE original text; definition text;
BEGIN
  SELECT pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure) INTO original;
  definition:=replace(original,
    $old$ SELECT * INTO last_event FROM attendance_events WHERE employee_id=emp.id ORDER BY occurred_at DESC LIMIT 1;
 IF last_event.occurred_at>stamp-interval '3 seconds' THEN RAISE EXCEPTION 'Espera un momento antes de escanear otra vez'; END IF;$old$,
    $new$ SELECT * INTO last_event FROM attendance_events WHERE employee_id=emp.id ORDER BY occurred_at DESC LIMIT 1;
 IF chosen IN ('entry','break','return','exit') THEN
  SELECT count(*) INTO existing FROM attendance_events e WHERE e.company_id=c.id AND e.employee_id=emp.id AND e.action=chosen AND e.occurred_at>coalesce((SELECT max(closed.occurred_at) FROM attendance_events closed WHERE closed.company_id=c.id AND closed.employee_id=emp.id AND closed.action IN ('exit','extra_exit','remote_end')),'-infinity'::timestamptz);
 END IF;
 main:=attendance_private.scan_sequence_error(chosen,last_event.action,existing>0);
 IF main IS NOT NULL THEN RAISE EXCEPTION '% · %',emp.name,main; END IF;
 IF last_event.occurred_at>stamp-interval '3 seconds' THEN RAISE EXCEPTION 'Espera un momento antes de escanear otra vez'; END IF;$new$);
  IF definition=original THEN RAISE EXCEPTION 'No se encontró el paso de escaneo esperado'; END IF;
  EXECUTE definition;
END $$;

DO $$
BEGIN
  IF attendance_private.scan_sequence_error('entry','entry',true) NOT LIKE '%entrada ya estaba registrada%' THEN RAISE EXCEPTION 'La entrada duplicada no fue rechazada'; END IF;
  IF attendance_private.scan_sequence_error('exit','exit',true) NOT LIKE '%salida ya estaba registrada%' THEN RAISE EXCEPTION 'La salida duplicada no fue rechazada'; END IF;
  IF attendance_private.scan_sequence_error('break','return',true) NOT LIKE '%descanso ya estaba registrado%' THEN RAISE EXCEPTION 'El descanso duplicado no fue rechazado'; END IF;
  IF attendance_private.scan_sequence_error('return','return',true) NOT LIKE '%regreso ya estaba registrado%' THEN RAISE EXCEPTION 'El regreso duplicado no fue rechazado'; END IF;
  IF attendance_private.scan_sequence_error('entry','exit',false) IS NOT NULL THEN RAISE EXCEPTION 'No se permite iniciar otra jornada'; END IF;
  IF attendance_private.scan_sequence_error('return','entry',false) IS NOT NULL THEN RAISE EXCEPTION 'Se bloqueó el regreso automático'; END IF;
  IF attendance_private.scan_sequence_error('exit',NULL,false)<>'Primero registra Entrada.' THEN RAISE EXCEPTION 'La salida sin entrada no fue rechazada'; END IF;
END $$;