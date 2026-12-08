DO $$
DECLARE body text; original text;
BEGIN
 body:=pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure);
 original:=body;
 body:=replace(body,'jsonb_typeof(_payload->''day_schedules'')<>''array''','jsonb_typeof(_payload->''day_schedules'') IS DISTINCT FROM ''array''');
 IF body=original THEN RAISE EXCEPTION 'No se encontró la validación por día'; END IF;
 EXECUTE body;
END $$;