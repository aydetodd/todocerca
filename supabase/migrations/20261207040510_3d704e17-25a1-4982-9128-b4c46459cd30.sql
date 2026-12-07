CREATE OR REPLACE FUNCTION public.attendance_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN RAISE EXCEPTION 'Attendance history is immutable'; END $$;
REVOKE ALL ON FUNCTION public.attendance_immutable() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_immutable() TO service_role;