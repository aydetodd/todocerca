DROP TRIGGER IF EXISTS attendance_inbox_notice ON public.attendance_events;
DO $patch$ DECLARE original text; modified text; BEGIN
 original:=pg_get_functiondef('public.operational_inbox_notice()'::regprocedure);
 IF strpos(original,'IF TG_TABLE_NAME=''attendance_events'' THEN RETURN NEW; END IF;')=0 THEN
  modified:=replace(original,'IF TG_TABLE_NAME=''attendance_events'' THEN','IF TG_TABLE_NAME=''attendance_events'' THEN RETURN NEW; END IF;'||E'\nIF TG_TABLE_NAME=''attendance_events'' THEN');
  IF modified=original THEN RAISE EXCEPTION 'No se encontró el bloque de avisos de asistencia'; END IF;
  EXECUTE modified;
 END IF;
END $patch$;
CREATE OR REPLACE FUNCTION attendance_private.attendance_refresh_notices() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN RETURN; END $$;
CREATE OR REPLACE FUNCTION messaging_private.attendance_refresh_notices() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN RETURN; END $$;
CREATE OR REPLACE FUNCTION public.attendance_refresh_notices() RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ BEGIN RETURN; END $$;
REVOKE ALL ON FUNCTION attendance_private.attendance_refresh_notices(), messaging_private.attendance_refresh_notices(), public.attendance_refresh_notices() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION attendance_private.attendance_refresh_notices(), messaging_private.attendance_refresh_notices(), public.attendance_refresh_notices() TO authenticated,service_role;
DO $verify$ DECLARE test_id uuid:=gen_random_uuid(); inserted_rows integer; BEGIN
 IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.attendance_events'::regclass AND tgname='attendance_inbox_notice') THEN RAISE EXCEPTION 'Sigue activo el aviso de checadas'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.terminal_chofer_reportes'::regclass AND tgname='driver_report_inbox_notice' AND tgenabled='O') THEN RAISE EXCEPTION 'Se alteró el aviso del chofer'; END IF;
 CREATE TEMP TABLE attendance_events AS SELECT * FROM public.attendance_events WITH NO DATA;
 CREATE TRIGGER test_attendance_notice AFTER INSERT ON attendance_events FOR EACH ROW EXECUTE FUNCTION public.operational_inbox_notice();
 INSERT INTO attendance_events SELECT (jsonb_populate_record(NULL::public.attendance_events,to_jsonb(e)||jsonb_build_object('id',test_id))).* FROM public.attendance_events e LIMIT 1;
 GET DIAGNOSTICS inserted_rows=ROW_COUNT;
 IF inserted_rows<>1 THEN RAISE EXCEPTION 'Falta una checada para la prueba aislada'; END IF;
 IF NOT EXISTS(SELECT 1 FROM attendance_events WHERE id=test_id) THEN RAISE EXCEPTION 'La checada no se conservó'; END IF;
 IF EXISTS(SELECT 1 FROM public.messages WHERE notice_key='attendance-event:'||test_id::text) THEN RAISE EXCEPTION 'La checada generó un mensaje'; END IF;
 DROP TABLE attendance_events;
END $verify$;