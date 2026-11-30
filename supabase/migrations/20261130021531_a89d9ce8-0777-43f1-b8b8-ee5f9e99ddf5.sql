CREATE OR REPLACE FUNCTION public.auth_user_id_by_email(_email text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT id
  FROM auth.users
  WHERE lower(email) = lower(trim(_email))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.auth_user_id_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_user_id_by_email(text) TO service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_real_email text;
BEGIN
    v_real_email := CASE
      WHEN NEW.email IS NOT NULL AND lower(NEW.email) NOT LIKE '%@todocerca.app' THEN lower(trim(NEW.email))
      ELSE NULL
    END;

    INSERT INTO public.profiles (user_id, nombre, apodo, role, telefono, email, recovery_email)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'nombre', 'Usuario'),
        COALESCE(NEW.raw_user_meta_data->>'apodo', NEW.raw_user_meta_data->>'nombre', 'Usuario'),
        COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'cliente'),
        NEW.raw_user_meta_data->>'telefono',
        NEW.email,
        v_real_email
    );
    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        RAISE WARNING 'Error creating profile for user %: %', NEW.id, SQLERRM;
        RETURN NEW;
END;
$function$;