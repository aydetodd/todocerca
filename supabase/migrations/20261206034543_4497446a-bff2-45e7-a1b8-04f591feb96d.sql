ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS read_at timestamptz;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS thread_key text;
CREATE OR REPLACE FUNCTION public.messages_protect_history() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF TG_OP='INSERT' THEN NEW.created_at:=clock_timestamp(); NEW.is_read:=false; NEW.read_at:=null; NEW.thread_key:=least(NEW.sender_id::text,NEW.receiver_id::text)||':'||greatest(NEW.sender_id::text,NEW.receiver_id::text); RETURN NEW; END IF;
IF (NEW.id,NEW.sender_id,NEW.receiver_id,NEW.message,NEW.is_panic,NEW.created_at,NEW.thread_key) IS DISTINCT FROM (OLD.id,OLD.sender_id,OLD.receiver_id,OLD.message,OLD.is_panic,OLD.created_at,OLD.thread_key) THEN RAISE EXCEPTION 'Message history is immutable'; END IF;
IF OLD.is_read IS TRUE AND NEW.is_read IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Read receipts cannot be undone'; END IF;
IF NEW.is_read IS TRUE THEN NEW.read_at:=coalesce(OLD.read_at,clock_timestamp()); ELSE NEW.read_at:=OLD.read_at; END IF; RETURN NEW; END $$;
CREATE TRIGGER messages_protect_history BEFORE INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.messages_protect_history();
DROP POLICY IF EXISTS "Users can send messages" ON public.messages;
CREATE POLICY "Users can send messages" ON public.messages FOR INSERT TO authenticated WITH CHECK(auth.uid()=sender_id AND receiver_id IS NOT NULL AND sender_id<>'00000000-0000-0000-0000-000000000001'::uuid AND NOT EXISTS(SELECT 1 FROM public.user_contacts c WHERE c.user_id=receiver_id AND c.contact_user_id=sender_id AND c.blocked=true));
DROP POLICY IF EXISTS "Users can update messages they received" ON public.messages;
CREATE POLICY "Users can update messages they received" ON public.messages FOR UPDATE TO authenticated USING(auth.uid()=receiver_id) WITH CHECK(auth.uid()=receiver_id);
GRANT SELECT,INSERT,UPDATE ON public.messages TO authenticated; GRANT ALL ON public.messages TO service_role;
CREATE INDEX IF NOT EXISTS messages_inbox_idx ON public.messages(receiver_id,created_at DESC);
CREATE TABLE public.messaging_device_keys(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,public_key jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT ON public.messaging_device_keys TO authenticated; GRANT ALL ON public.messaging_device_keys TO service_role;
ALTER TABLE public.messaging_device_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users read public messaging keys" ON public.messaging_device_keys FOR SELECT TO authenticated USING(true);
CREATE POLICY "Users register their own public keys" ON public.messaging_device_keys FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid() AND public_key->>'kty'='RSA' AND NOT public_key ? 'd');
CREATE INDEX messaging_keys_user_idx ON public.messaging_device_keys(user_id);
CREATE OR REPLACE FUNCTION public.operational_inbox_notice() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE recipient uuid; notice text; company_owner uuid; BEGIN
IF TG_TABLE_NAME='attendance_events' THEN
SELECT owner_id INTO company_owner FROM public.attendance_companies WHERE id=NEW.company_id;
notice:='Asistencia · '||coalesce(NEW.employee_snapshot->>'name','Empleado')||' · '||CASE NEW.action WHEN 'entry' THEN 'Entrada' WHEN 'break' THEN 'Descanso' WHEN 'return' THEN 'Regreso' WHEN 'exit' THEN 'Salida' WHEN 'extra_exit' THEN 'Salida extra' WHEN 'remote' THEN 'Remoto' ELSE NEW.action END||E'\n'||to_char(NEW.occurred_at AT TIME ZONE 'America/Hermosillo','DD/MM/YYYY HH24:MI')||E'\nhttps://todocerca.mx/asistencia';
FOR recipient IN SELECT company_owner UNION SELECT user_id FROM public.attendance_members WHERE company_id=NEW.company_id AND role='executive_terminal' AND status='active' LOOP
INSERT INTO public.messages(sender_id,receiver_id,message) VALUES('00000000-0000-0000-0000-000000000001',recipient,notice); END LOOP;
ELSIF TG_TABLE_NAME='terminal_chofer_reportes' THEN
INSERT INTO public.messages(sender_id,receiver_id,message) VALUES('00000000-0000-0000-0000-000000000001',NEW.owner_id,'Reporte de jornada · '||NEW.jornada_date::text||E'\nReporte guardado. Consulta los importes y viajes en tu panel.\nhttps://todocerca.mx/panel');
END IF; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.operational_inbox_notice() FROM public,anon,authenticated;
CREATE TRIGGER attendance_inbox_notice AFTER INSERT ON public.attendance_events FOR EACH ROW EXECUTE FUNCTION public.operational_inbox_notice();
CREATE TRIGGER driver_report_inbox_notice AFTER INSERT ON public.terminal_chofer_reportes FOR EACH ROW EXECUTE FUNCTION public.operational_inbox_notice();