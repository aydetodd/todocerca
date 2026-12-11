CREATE INDEX attendance_test_history_company_idx ON public.attendance_test_history(company_id);
ALTER TABLE attendance_private.test_cleanup_scope ADD COLUMN adopt boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.attendance_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_TABLE_NAME IN ('attendance_events','attendance_presence_checks','attendance_time_bank','attendance_receipts','attendance_audit') AND current_user=(SELECT pg_get_userbyid(proowner) FROM pg_proc WHERE oid='attendance_private.test_stamp()'::regprocedure) AND EXISTS(SELECT 1 FROM attendance_private.test_cleanup_scope s JOIN public.attendance_companies c ON c.id=s.company_id WHERE s.company_id=OLD.company_id AND s.transaction_id=txid_current() AND c.test_mode AND ((s.adopt AND TG_OP='UPDATE' AND NEW.is_test AND to_jsonb(NEW)-'is_test'=to_jsonb(OLD)-'is_test') OR (NOT s.adopt AND OLD.is_test AND c.owner_id=auth.uid() AND public.attendance_role(c.id)='owner' AND ((TG_OP='DELETE' AND NOT s.promote) OR (TG_OP='UPDATE' AND s.promote AND to_jsonb(NEW)-'is_test'=to_jsonb(OLD)-'is_test' AND NOT NEW.is_test))))) THEN IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW; END IF;
 RAISE EXCEPTION 'Attendance history is immutable'; END $$;
DO $$ DECLARE d text; BEGIN SELECT pg_get_functiondef('attendance_private.dispatch(uuid,text,jsonb,uuid)'::regprocedure) INTO d; d:=replace(d,'INSERT INTO attendance_private.test_cleanup_scope VALUES(_company,txid_current(),true);','INSERT INTO attendance_private.test_cleanup_scope(company_id,transaction_id,promote) VALUES(_company,txid_current(),true);'); d:=replace(d,'INSERT INTO attendance_private.test_cleanup_scope VALUES(_company,txid_current(),false);','INSERT INTO attendance_private.test_cleanup_scope(company_id,transaction_id,promote) VALUES(_company,txid_current(),false);'); EXECUTE d; END $$;
CREATE FUNCTION attendance_private.adopt_confirmed_legacy_tests() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE c record; n bigint:=0; qty bigint; cutoff timestamptz:='2026-12-11T17:03:00Z'; BEGIN
 FOR c IN SELECT id FROM public.attendance_companies WHERE test_mode AND production_confirmed_at IS NULL ORDER BY id FOR UPDATE LOOP
  INSERT INTO attendance_private.test_cleanup_scope(company_id,transaction_id,adopt) VALUES(c.id,txid_current(),true);
  UPDATE public.attendance_events SET is_test=true WHERE company_id=c.id AND NOT is_test AND created_at<=cutoff; GET DIAGNOSTICS qty=ROW_COUNT; n:=n+qty;
  UPDATE public.attendance_presence_checks SET is_test=true WHERE company_id=c.id AND NOT is_test AND created_at<=cutoff;
  UPDATE public.attendance_time_bank SET is_test=true WHERE company_id=c.id AND NOT is_test AND created_at<=cutoff;
  UPDATE public.attendance_receipts SET is_test=true WHERE company_id=c.id AND NOT is_test AND created_at<=cutoff;
  UPDATE public.attendance_audit SET is_test=true WHERE company_id=c.id AND NOT is_test AND created_at<=cutoff;
  UPDATE public.attendance_employees SET is_test=true WHERE company_id=c.id AND NOT is_test AND created_at<=cutoff;
  UPDATE public.attendance_shifts SET is_test=true WHERE company_id=c.id AND NOT is_test AND created_at<=cutoff;
  UPDATE public.attendance_calendar_days SET is_test=true WHERE company_id=c.id AND NOT is_test AND created_at<=cutoff;
  DELETE FROM attendance_private.test_cleanup_scope WHERE company_id=c.id;
  UPDATE public.attendance_companies SET updated_at=clock_timestamp() WHERE id=c.id;
 END LOOP; RETURN jsonb_build_object('classified_events',n,'deleted',0); END $$;
REVOKE ALL ON FUNCTION attendance_private.adopt_confirmed_legacy_tests() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.adopt_confirmed_legacy_tests() TO service_role;