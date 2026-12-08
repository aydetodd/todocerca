ALTER FUNCTION public.attendance_refresh_notices() SET SCHEMA attendance_private;
CREATE FUNCTION public.attendance_refresh_notices() RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT attendance_private.attendance_refresh_notices() $$;
REVOKE ALL ON FUNCTION public.attendance_refresh_notices() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attendance_refresh_notices() TO authenticated;
REVOKE ALL ON FUNCTION attendance_private.attendance_refresh_notices() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION attendance_private.attendance_refresh_notices() TO authenticated,service_role;