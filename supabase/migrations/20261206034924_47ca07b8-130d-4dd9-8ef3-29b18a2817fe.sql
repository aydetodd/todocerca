ALTER TABLE public.messages ADD COLUMN source_company_id uuid;
ALTER TABLE public.messages ADD COLUMN notice_key text;
CREATE UNIQUE INDEX messages_notice_unique ON public.messages(receiver_id,notice_key) WHERE notice_key IS NOT NULL;
DROP POLICY "Users can view their own messages" ON public.messages;
CREATE POLICY "Users can view their own messages" ON public.messages FOR SELECT TO authenticated USING (((auth.uid()=sender_id) OR (auth.uid()=receiver_id)) AND (source_company_id IS NULL OR public.attendance_role(source_company_id) IN ('owner','executive_terminal')));
ALTER TABLE public.terminal_chofer_reportes RENAME COLUMN whatsapp_status TO notification_status;
ALTER TABLE public.terminal_chofer_reportes ALTER COLUMN notification_status SET DEFAULT 'stored';
ALTER TABLE public.qard_refund_notifications RENAME COLUMN whatsapp_status TO notification_status;
CREATE OR REPLACE FUNCTION public.create_internal_tracking_invite(_group uuid,_phone text,_nickname text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE g public.tracking_groups; inv public.tracking_invitations; target uuid; BEGIN
SELECT * INTO g FROM public.tracking_groups WHERE id=_group FOR UPDATE;
IF g.id IS NULL OR g.owner_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Only the group owner can invite'; END IF;
IF length(_nickname)>100 OR length(_phone)>25 THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
SELECT user_id INTO target FROM public.find_user_by_phone(_phone);
IF target IS NULL THEN RAISE EXCEPTION 'Recipient must register in TodoCerca'; END IF;
IF EXISTS(SELECT 1 FROM public.tracking_invitations WHERE group_id=_group AND public.normalize_phone(phone_number)=public.normalize_phone(_phone) AND status='pending' AND expires_at>now()) THEN RAISE EXCEPTION 'An invitation is already pending'; END IF;
INSERT INTO public.tracking_invitations(group_id,phone_number,nickname,invited_by) VALUES(_group,_phone,_nickname,auth.uid()) RETURNING * INTO inv;
INSERT INTO public.messages(sender_id,receiver_id,message) VALUES('00000000-0000-0000-0000-000000000001',target,'Invitación al grupo '||g.name||E'\nAbre TodoCerca y acepta tu invitación en Rastreo GPS.\nhttps://todocerca.mx/tracking-gps');
RETURN to_jsonb(inv); END $$;
REVOKE ALL ON FUNCTION public.create_internal_tracking_invite(uuid,text,text) FROM public,anon; GRANT EXECUTE ON FUNCTION public.create_internal_tracking_invite(uuid,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.operational_inbox_notice() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE recipient uuid; notice text; company_owner uuid; BEGIN
IF TG_TABLE_NAME='attendance_events' THEN
SELECT owner_id INTO company_owner FROM public.attendance_companies WHERE id=NEW.company_id;
notice:='Asistencia · '||coalesce(NEW.employee_snapshot->>'name','Empleado')||' · '||CASE NEW.action WHEN 'entry' THEN 'Entrada' WHEN 'break_start' THEN 'Descanso' WHEN 'break_end' THEN 'Regreso' WHEN 'exit' THEN 'Salida' WHEN 'extra_exit' THEN 'Salida extra' WHEN 'remote_start' THEN 'Remoto' ELSE NEW.action END||E'\n'||to_char(NEW.occurred_at AT TIME ZONE 'America/Hermosillo','DD/MM/YYYY HH24:MI')||E'\nhttps://todocerca.mx/asistencia';
FOR recipient IN SELECT company_owner UNION SELECT user_id FROM public.attendance_members WHERE company_id=NEW.company_id AND role='executive_terminal' AND status='active' LOOP
INSERT INTO public.messages(sender_id,receiver_id,message,source_company_id,notice_key) VALUES('00000000-0000-0000-0000-000000000001',recipient,notice,NEW.company_id,'attendance-event:'||NEW.id::text) ON CONFLICT(receiver_id,notice_key) WHERE notice_key IS NOT NULL DO NOTHING; END LOOP;
ELSIF TG_TABLE_NAME='terminal_chofer_reportes' THEN
INSERT INTO public.messages(sender_id,receiver_id,message,notice_key) VALUES('00000000-0000-0000-0000-000000000001',NEW.owner_id,'Reporte de jornada · '||NEW.jornada_date::text||E'\nReporte guardado. Consulta los importes y viajes en tu panel.\nhttps://todocerca.mx/panel','driver-report:'||NEW.id::text) ON CONFLICT(receiver_id,notice_key) WHERE notice_key IS NOT NULL DO NOTHING;
END IF; RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.attendance_refresh_notices() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE s record; phase record; recipient uuid; today date:=(now() AT TIME ZONE 'America/Hermosillo')::date; local_time time:=(now() AT TIME ZONE 'America/Hermosillo')::time; BEGIN
IF auth.uid() IS NULL THEN RETURN; END IF;
FOR s IN SELECT sh.*,co.owner_id FROM public.attendance_shifts sh JOIN public.attendance_companies co ON co.id=sh.company_id WHERE public.attendance_role(sh.company_id) IN ('owner','executive_terminal','guard_terminal') LOOP
IF NOT (extract(dow FROM today)::int=ANY(s.working_days)) THEN CONTINUE; END IF;
FOR phase IN SELECT * FROM (VALUES ('break_start',s.break_start,'Descanso programado'),('break_end',s.break_end,'Fin del descanso programado'),('exit',s.end_time,'Cierre de turno disponible')) AS phases(kind,due,label) LOOP
IF phase.due IS NULL OR local_time<phase.due OR (phase.kind IN ('break_start','break_end') AND NOT s.automatic_break) THEN CONTINUE; END IF;
FOR recipient IN SELECT s.owner_id UNION SELECT user_id FROM public.attendance_members WHERE company_id=s.company_id AND role='executive_terminal' AND status='active' LOOP
INSERT INTO public.messages(sender_id,receiver_id,message,source_company_id,notice_key) VALUES('00000000-0000-0000-0000-000000000001',recipient,phase.label||' · '||s.name||' · '||today::text||E'\nEste aviso de horario no confirma presencia ni regreso. Consulta las marcas y el reporte en TodoCerca.\nhttps://todocerca.mx/asistencia',s.company_id,'attendance-schedule:'||s.id::text||':'||today::text||':'||phase.kind) ON CONFLICT(receiver_id,notice_key) WHERE notice_key IS NOT NULL DO NOTHING;
END LOOP; END LOOP; END LOOP; END $$;
REVOKE ALL ON FUNCTION public.attendance_refresh_notices() FROM public,anon; GRANT EXECUTE ON FUNCTION public.attendance_refresh_notices() TO authenticated;