CREATE SCHEMA IF NOT EXISTS messaging_private;
REVOKE ALL ON SCHEMA messaging_private FROM public,anon; GRANT USAGE ON SCHEMA messaging_private TO authenticated,service_role;
ALTER FUNCTION public.attendance_refresh_notices() SET SCHEMA messaging_private;
ALTER FUNCTION public.create_internal_tracking_invite(uuid,text,text) SET SCHEMA messaging_private;
CREATE FUNCTION public.attendance_refresh_notices() RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT messaging_private.attendance_refresh_notices() $$;
CREATE FUNCTION public.create_internal_tracking_invite(_group uuid,_phone text,_nickname text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT messaging_private.create_internal_tracking_invite(_group,_phone,_nickname) $$;
REVOKE ALL ON FUNCTION public.attendance_refresh_notices(),public.create_internal_tracking_invite(uuid,text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.attendance_refresh_notices(),public.create_internal_tracking_invite(uuid,text,text) TO authenticated;