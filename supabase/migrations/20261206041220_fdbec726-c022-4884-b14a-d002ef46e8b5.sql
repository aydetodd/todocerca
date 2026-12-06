DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS signature
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prorettype IN ('trigger'::regtype, 'event_trigger'::regtype)
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.signature);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.signature);
  END LOOP;
  FOR f IN
    SELECT p.oid::regprocedure AS signature
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY(ARRAY[
        'add_contact_by_phone', 'admin_approve_ruta_maestra', 'admin_approve_solicitud_cambio',
        'admin_reject_ruta_maestra', 'admin_reject_solicitud_cambio', 'ev_aceptar_validador',
        'ev_crear_pases_masivos', 'unlink_producto_from_ruta_maestra'
      ])
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f.signature);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', f.signature);
  END LOOP;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prorettype IN ('trigger'::regtype,'event_trigger'::regtype)
      AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))
  ) THEN RAISE EXCEPTION 'Trigger functions remain exposed'; END IF;
  IF NOT has_function_privilege('authenticated', 'public.attendance_command(uuid,text,jsonb,uuid)', 'EXECUTE')
    OR NOT has_function_privilege('authenticated', 'public.attendance_snapshot(uuid,date)', 'EXECUTE')
  THEN RAISE EXCEPTION 'Attendance access regression'; END IF;
END $$;