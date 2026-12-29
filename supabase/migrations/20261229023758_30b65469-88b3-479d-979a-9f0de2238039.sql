ALTER FUNCTION public.attendance_reader_manage(uuid,text,jsonb) SET SCHEMA attendance_private;
CREATE FUNCTION public.attendance_reader_manage(_company uuid,_operation text,_payload jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT attendance_private.attendance_reader_manage(_company,_operation,_payload) $$;
REVOKE ALL ON FUNCTION public.attendance_reader_manage(uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attendance_reader_manage(uuid,text,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION attendance_private.attendance_reader_manage(uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION attendance_private.attendance_reader_manage(uuid,text,jsonb) TO authenticated;