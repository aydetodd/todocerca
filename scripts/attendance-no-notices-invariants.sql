-- Run inside a transaction and retain no fixture rows or messages.
BEGIN;
DO $$
DECLARE test_id uuid := gen_random_uuid(); original_rows bigint; actual_rows integer;
BEGIN
 SELECT count(*) INTO original_rows FROM public.attendance_events;
 IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.attendance_events'::regclass AND tgname='attendance_inbox_notice') THEN
  RAISE EXCEPTION 'Attendance marks still have an inbox trigger';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.terminal_chofer_reportes'::regclass AND tgname='driver_report_inbox_notice' AND tgenabled='O') THEN
  RAISE EXCEPTION 'The driver report trigger was changed';
 END IF;
 CREATE TEMP TABLE attendance_events AS SELECT * FROM public.attendance_events WITH NO DATA;
 CREATE TRIGGER test_attendance_notice AFTER INSERT ON attendance_events FOR EACH ROW EXECUTE FUNCTION public.operational_inbox_notice();
 INSERT INTO attendance_events
 SELECT (jsonb_populate_record(NULL::public.attendance_events,to_jsonb(e)||jsonb_build_object('id',test_id))).*
 FROM public.attendance_events e LIMIT 1;
 GET DIAGNOSTICS actual_rows=ROW_COUNT;
 IF actual_rows<>1 OR NOT EXISTS(SELECT 1 FROM attendance_events WHERE id=test_id) THEN
  RAISE EXCEPTION 'The isolated mark was not stored';
 END IF;
 IF EXISTS(SELECT 1 FROM public.messages WHERE notice_key='attendance-event:'||test_id::text) THEN
  RAISE EXCEPTION 'Attendance produced a message';
 END IF;
 IF (SELECT count(*) FROM public.attendance_events)<>original_rows THEN
  RAISE EXCEPTION 'Real marks changed during the isolated check';
 END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE p.proname='attendance_refresh_notices' AND n.nspname IN ('public','attendance_private','messaging_private')
  AND pg_get_functiondef(p.oid) ILIKE '%INSERT INTO%messages%') THEN
  RAISE EXCEPTION 'A scheduled attendance notice path remains';
 END IF;
 RAISE NOTICE 'PASS: stored mark without messages; driver trigger intact; real history intact; scheduled notices disabled';
END $$;
ROLLBACK;