CREATE OR REPLACE FUNCTION public.messages_protect_history() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF TG_OP='INSERT' THEN NEW.created_at:=clock_timestamp(); NEW.is_read:=false; NEW.read_at:=null; NEW.thread_key:=least(NEW.sender_id::text,NEW.receiver_id::text)||':'||greatest(NEW.sender_id::text,NEW.receiver_id::text); RETURN NEW; END IF;
IF (NEW.id,NEW.sender_id,NEW.receiver_id,NEW.message,NEW.is_panic,NEW.created_at,NEW.thread_key,NEW.source_company_id,NEW.notice_key) IS DISTINCT FROM (OLD.id,OLD.sender_id,OLD.receiver_id,OLD.message,OLD.is_panic,OLD.created_at,OLD.thread_key,OLD.source_company_id,OLD.notice_key) THEN RAISE EXCEPTION 'Message history is immutable'; END IF;
IF OLD.is_read IS TRUE AND NEW.is_read IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Read receipts cannot be undone'; END IF;
IF NEW.is_read IS TRUE THEN NEW.read_at:=coalesce(OLD.read_at,clock_timestamp()); ELSE NEW.read_at:=OLD.read_at; END IF; RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.commerce_inbox_notice() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE merchant uuid; recipient uuid; notice text; BEGIN
IF TG_TABLE_NAME='taxi_requests' THEN
IF TG_OP='INSERT' THEN recipient:=NEW.driver_id; notice:='Nueva solicitud de transporte. Revisa tu bandeja.';
ELSIF NEW.status IS DISTINCT FROM OLD.status THEN recipient:=NEW.passenger_id; notice:='Tu solicitud de transporte cambió de estado. Consulta TodoCerca.'; ELSE RETURN NEW; END IF;
IF recipient IS NOT NULL THEN INSERT INTO public.messages(sender_id,receiver_id,message) VALUES('00000000-0000-0000-0000-000000000001',recipient,notice); END IF; RETURN NEW;
END IF;
SELECT user_id INTO merchant FROM public.proveedores WHERE id=NEW.proveedor_id;
IF TG_OP='UPDATE' AND NEW.estado IS NOT DISTINCT FROM OLD.estado THEN RETURN NEW; END IF;
IF TG_TABLE_NAME='pedidos' THEN notice:='Apartado #'||NEW.numero_orden::text||CASE WHEN TG_OP='INSERT' THEN ' registrado.' ELSE ' actualizado. Consulta su estado en TodoCerca.' END;
ELSE notice:='Cita del '||NEW.fecha::text||' a las '||NEW.hora_inicio::text||CASE WHEN TG_OP='INSERT' THEN ' registrada.' ELSE ' actualizada. Consulta su estado en TodoCerca.' END; END IF;
FOR recipient IN SELECT merchant UNION SELECT NEW.cliente_user_id LOOP
IF recipient IS NOT NULL THEN INSERT INTO public.messages(sender_id,receiver_id,message) VALUES('00000000-0000-0000-0000-000000000001',recipient,notice); END IF; END LOOP; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.commerce_inbox_notice() FROM public,anon,authenticated;
CREATE TRIGGER orders_inbox_notice AFTER INSERT OR UPDATE ON public.pedidos FOR EACH ROW EXECUTE FUNCTION public.commerce_inbox_notice();
CREATE TRIGGER appointments_inbox_notice AFTER INSERT OR UPDATE ON public.citas FOR EACH ROW EXECUTE FUNCTION public.commerce_inbox_notice();
CREATE TRIGGER transport_request_inbox_notice AFTER INSERT OR UPDATE ON public.taxi_requests FOR EACH ROW EXECUTE FUNCTION public.commerce_inbox_notice();