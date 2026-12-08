DO $patch$
DECLARE def text; original text;
BEGIN
 def:=pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure);
 original:=def;
 def:=replace(def,'ELSIF _operation IN (''save_employee'',''deactivate_employee'',''save_shift'',''activate_employee'',''import_employees'') THEN','ELSIF _operation IN (''save_employee'',''deactivate_employee'',''save_shift'',''update_shift'',''activate_employee'',''import_employees'') THEN');
 IF def=original THEN RAISE EXCEPTION 'No se encontró el permiso de turnos'; END IF;
 original:=def;
 def:=replace(def,'ELSIF _operation=''save_shift'' THEN','ELSIF _operation IN (''save_shift'',''update_shift'') THEN');
 IF def=original THEN RAISE EXCEPTION 'No se encontró el guardado de turnos'; END IF;
 original:=def;
 def:=replace(def,'INSERT INTO attendance_shifts(company_id,name,start_time,end_time,break_start,break_end,automatic_break) VALUES(c.id,trim(_payload->>''name''),(_payload->>''start_time'')::time,(_payload->>''end_time'')::time,nullif(_payload->>''break_start'','''')::time,nullif(_payload->>''break_end'','''')::time,coalesce((_payload->>''automatic_break'')::boolean,false)) RETURNING id INTO target;',
 'IF _operation=''update_shift'' THEN UPDATE attendance_shifts SET name=trim(_payload->>''name''),start_time=(_payload->>''start_time'')::time,end_time=(_payload->>''end_time'')::time,break_start=nullif(_payload->>''break_start'','''')::time,break_end=nullif(_payload->>''break_end'','''')::time,automatic_break=coalesce((_payload->>''automatic_break'')::boolean,false),updated_at=stamp WHERE id=nullif(_payload->>''id'','''')::uuid AND company_id=c.id RETURNING id INTO target; IF target IS NULL THEN RAISE EXCEPTION ''Turno no disponible''; END IF; ELSE INSERT INTO attendance_shifts(company_id,name,start_time,end_time,break_start,break_end,automatic_break) VALUES(c.id,trim(_payload->>''name''),(_payload->>''start_time'')::time,(_payload->>''end_time'')::time,nullif(_payload->>''break_start'','''')::time,nullif(_payload->>''break_end'','''')::time,coalesce((_payload->>''automatic_break'')::boolean,false)) RETURNING id INTO target; END IF;');
 IF def=original THEN RAISE EXCEPTION 'No se encontró el alta de turnos'; END IF;
 EXECUTE def;
END $patch$;

DO $patch$
DECLARE def text; original text;
BEGIN
 def:=pg_get_functiondef('attendance_private.dispatch(uuid,text,jsonb,uuid)'::regprocedure);
 original:=def;
 def:=replace(def,'IF _operation=''save_shift'' THEN','IF _operation IN (''save_shift'',''update_shift'') THEN');
 IF def=original THEN RAISE EXCEPTION 'No se encontró la validación de turnos'; END IF;
 original:=def;
 def:=replace(def,'UPDATE public.attendance_shifts SET working_days=ARRAY(SELECT d::integer FROM jsonb_array_elements_text(_payload->''working_days'') d),day_schedules=_payload->''day_schedules'' WHERE id=(res->>''id'')::uuid AND company_id=_company;',
 'UPDATE public.attendance_shifts SET working_days=ARRAY(SELECT d::integer FROM jsonb_array_elements_text(_payload->''working_days'') d),day_schedules=_payload->''day_schedules'' WHERE id=(res->>''id'')::uuid AND company_id=_company; UPDATE public.attendance_companies SET updated_at=clock_timestamp() WHERE id=_company;');
 IF def=original THEN RAISE EXCEPTION 'No se encontró el horario por día'; END IF;
 EXECUTE def;
END $patch$;