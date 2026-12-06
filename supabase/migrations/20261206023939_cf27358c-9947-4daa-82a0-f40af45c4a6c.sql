ALTER TABLE public.attendance_events ADD COLUMN employee_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE FUNCTION attendance_private.capture_event_context() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE e public.attendance_employees; s public.attendance_shifts; BEGIN
 SELECT * INTO e FROM attendance_employees WHERE id=NEW.employee_id AND company_id=NEW.company_id;
 IF e.id IS NULL THEN RAISE EXCEPTION 'Empleado de otra empresa'; END IF;
 IF NEW.action NOT IN ('entry','break','return','exit','extra_exit','remote_start','remote_end') THEN RAISE EXCEPTION 'Acción no válida'; END IF;
 IF NEW.action LIKE 'remote_%' AND (NEW.latitude IS NULL OR NEW.longitude IS NULL OR NOT (NEW.latitude BETWEEN -90 AND 90) OR NOT (NEW.longitude BETWEEN -180 AND 180) OR NEW.gps_accuracy IS NULL OR NOT (NEW.gps_accuracy BETWEEN 0 AND 100000)) THEN RAISE EXCEPTION 'Remoto requiere coordenadas y precisión GPS válidas'; END IF;
 SELECT * INTO s FROM attendance_shifts WHERE id=e.shift_id AND company_id=e.company_id;
 NEW.employee_snapshot:=jsonb_build_object('name',e.name,'position',e.position,'department',e.department,'shift',CASE WHEN s.id IS NULL THEN NULL ELSE to_jsonb(s) END);
 RETURN NEW; END $$;
CREATE TRIGGER attendance_event_context BEFORE INSERT ON public.attendance_events FOR EACH ROW EXECUTE FUNCTION attendance_private.capture_event_context();
REVOKE ALL ON FUNCTION attendance_private.capture_event_context() FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION attendance_private.capture_event_context() TO service_role;