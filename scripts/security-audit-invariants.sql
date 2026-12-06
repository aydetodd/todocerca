-- Read-only regression checks. A failed invariant raises division_by_zero.
SELECT
  1 / ((NOT has_table_privilege('authenticated', 'public.cuentas_boletos', 'UPDATE'))::integer) AS cannot_self_credit_tickets,
  1 / ((NOT has_table_privilege('authenticated', 'public.movimientos_boleto', 'INSERT'))::integer) AS cannot_forge_ticket_movements,
  1 / ((NOT has_table_privilege('authenticated', 'public.qard_secuencia_municipio', 'SELECT'))::integer) AS numbering_is_private,
  1 / ((has_table_privilege('service_role', 'public.cuentas_boletos', 'UPDATE'))::integer) AS trusted_ticket_service_preserved,
  1 / ((has_function_privilege('authenticated', 'public.attendance_command(uuid,text,jsonb,uuid)', 'EXECUTE'))::integer) AS attendance_commands_preserved,
  1 / ((has_function_privilege('authenticated', 'public.attendance_snapshot(uuid,date)', 'EXECUTE'))::integer) AS attendance_reports_preserved,
  1 / ((has_function_privilege('anon', 'public.get_public_routes_with_live_units(text,text,text)', 'EXECUTE'))::integer) AS public_transport_preserved,
  1 / ((NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prorettype IN ('trigger'::regtype, 'event_trigger'::regtype)
      AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))
  ))::integer) AS internal_triggers_not_callable;