DO $$ DECLARE body text; BEGIN
 SELECT pg_get_functiondef('attendance_private.protocol_event()'::regprocedure) INTO body;
 body:=replace(body,'UNION ALL SELECT NEW ORDER BY occurred_at','UNION ALL SELECT (NEW::public.attendance_events).* ORDER BY occurred_at');
 body:=replace(body,'sh:=first_event.employee_snapshot->''shift''; IF nullif(sh->>''template_hours'','''') IS NULL THEN RETURN NEW; END IF;','sh:=first_event.employee_snapshot->''shift''; IF sh IS NULL OR sh=''null''::jsonb THEN RETURN NEW; END IF;');
 body:=replace(body,'NEW.effective_seconds:=floor(total);','IF nullif(sh->>''template_hours'','''') IS NULL THEN NEW.effective_seconds:=NULL; NEW.automatic_overtime_minutes:=CASE WHEN b IS NULL OR extract(epoch FROM NEW.occurred_at-b)<=900 THEN 0 ELSE floor(extract(epoch FROM NEW.occurred_at-b)/60)::integer END; RETURN NEW; END IF; NEW.effective_seconds:=floor(total);');
 EXECUTE body;
 SELECT pg_get_functiondef('attendance_private.protocol_validate(jsonb)'::regprocedure) INTO body;
 body:=replace(body,'IF h IS NULL THEN RETURN; END IF;','IF lim IS NULL OR lim<=0 OR lim>168 OR lim::text=''NaN'' THEN RAISE EXCEPTION ''Revisa el máximo semanal''; END IF; IF h IS NULL THEN RETURN; END IF;');EXECUTE body;
 SELECT pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure) INTO body;
 body:=replace(body,'WHEN chosen=''break'' THEN ''return''','WHEN chosen=''rest_start'' THEN ''rest_end'' WHEN chosen=''break'' THEN ''return''');EXECUTE body;
 SELECT pg_get_functiondef('public.operational_inbox_notice()'::regprocedure) INTO body;
 body:=replace(body,'WHEN ''break_start'' THEN ''Descanso'' WHEN ''break_end'' THEN ''Regreso''','WHEN ''break'' THEN ''Descanso'' WHEN ''return'' THEN ''Regreso'' WHEN ''break_start'' THEN ''Descanso'' WHEN ''break_end'' THEN ''Regreso'' WHEN ''rest_start'' THEN ''Inicio de Reposo'' WHEN ''rest_end'' THEN ''Fin de Reposo''');EXECUTE body;
END $$;

CREATE OR REPLACE FUNCTION attendance_private.attendance_refresh_notices() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s record; phase record; recipient uuid; schedule jsonb; today date:=(now() AT TIME ZONE 'America/Hermosillo')::date; workday date; offset_days integer; starting timestamptz; ending timestamptz; break_a timestamptz; break_b timestamptz;
BEGIN
 IF auth.uid() IS NULL THEN RETURN; END IF;
 FOR s IN SELECT sh.*,co.owner_id FROM attendance_shifts sh JOIN attendance_companies co ON co.id=sh.company_id WHERE sh.archived_at IS NULL AND attendance_role(sh.company_id) IN ('owner','executive_terminal','guard_terminal') LOOP
 FOR offset_days IN 0..1 LOOP
 workday:=today-offset_days;
 IF NOT (extract(dow FROM workday)::integer=ANY(s.working_days)) THEN CONTINUE; END IF;
 SELECT value INTO schedule FROM jsonb_array_elements(s.day_schedules) WHERE (value->>'day')::integer=extract(dow FROM workday)::integer;
 IF schedule IS NULL THEN CONTINUE; END IF;
 starting:=(workday+(schedule->>'start_time')::time) AT TIME ZONE 'America/Hermosillo'; ending:=(workday+(schedule->>'end_time')::time) AT TIME ZONE 'America/Hermosillo'; IF ending<=starting THEN ending:=ending+interval '1 day'; END IF;
 break_a:=(workday+nullif(schedule->>'break_start','')::time) AT TIME ZONE 'America/Hermosillo'; IF break_a<starting THEN break_a:=break_a+interval '1 day'; END IF;
 break_b:=(workday+nullif(schedule->>'break_end','')::time) AT TIME ZONE 'America/Hermosillo'; IF break_b<=break_a THEN break_b:=break_b+interval '1 day'; END IF;
 FOR phase IN SELECT * FROM (VALUES ('break_start',break_a,'Descanso programado'),('break_end',break_b,'Fin del descanso programado'),('exit',ending,'Cierre de turno disponible')) AS phases(kind,due,label) LOOP
 IF phase.due IS NULL OR now()<phase.due OR now()>=phase.due+interval '1 day' OR (phase.kind IN ('break_start','break_end') AND NOT s.automatic_break) THEN CONTINUE; END IF;
 FOR recipient IN SELECT s.owner_id UNION SELECT user_id FROM attendance_members WHERE company_id=s.company_id AND role='executive_terminal' AND status='active' LOOP
 INSERT INTO messages(sender_id,receiver_id,message,source_company_id,notice_key) VALUES('00000000-0000-0000-0000-000000000001',recipient,phase.label||' · '||s.name||' · '||workday::text||E'\nEste aviso de horario no confirma presencia ni regreso. Consulta las marcas y el reporte en TodoCerca.\nhttps://todocerca.mx/asistencia',s.company_id,'attendance-schedule:'||s.id::text||':'||workday::text||':'||phase.kind) ON CONFLICT(receiver_id,notice_key) WHERE notice_key IS NOT NULL DO NOTHING;
 END LOOP; END LOOP; END LOOP; END LOOP;
END $$;