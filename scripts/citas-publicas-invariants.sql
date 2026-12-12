-- Read-only checks against the live policy. No appointment is changed.
DO $test$
DECLARE
  appointment_id uuid;
  owner_id uuid;
  visible_count integer;
BEGIN
  IF has_table_privilege('anon', 'public.citas_publicas', 'SELECT') THEN
    RAISE EXCEPTION 'Anonymous users must not read appointment records';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.citas_publicas', 'SELECT') THEN
    RAISE EXCEPTION 'Signed-in booking access must remain available';
  END IF;
  SELECT cp.id, p.user_id INTO appointment_id, owner_id
  FROM public.citas_publicas cp JOIN public.proveedores p ON p.id = cp.proveedor_id
  WHERE cp.fecha < (now() AT TIME ZONE 'America/Hermosillo')::date
  LIMIT 1;
  IF appointment_id IS NULL THEN
    RAISE EXCEPTION 'A historical appointment is required for these regression checks';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO visible_count FROM public.citas_publicas WHERE id = appointment_id;
  EXECUTE 'RESET ROLE';
  IF visible_count <> 1 THEN
    RAISE EXCEPTION 'Providers must retain their historical appointments';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);
  PERFORM set_config('request.jwt.claims', '{"sub":"ffffffff-ffff-4fff-8fff-ffffffffffff","role":"authenticated"}', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO visible_count FROM public.citas_publicas WHERE id = appointment_id;
  EXECUTE 'RESET ROLE';
  IF visible_count <> 0 THEN
    RAISE EXCEPTION 'Unrelated users must not read historical appointments';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '{}', true);
  RAISE NOTICE 'PASS: anonymous blocked, booking grant retained, provider history preserved, unrelated history blocked';
END
$test$;