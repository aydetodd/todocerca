REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.cuentas_boletos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.cuentas_boletos TO authenticated;
GRANT ALL ON public.cuentas_boletos TO service_role;
DROP POLICY IF EXISTS "Usuarios gestionan su cuenta de boletos" ON public.cuentas_boletos;
ALTER POLICY "Usuarios ven su cuenta de boletos" ON public.cuentas_boletos TO authenticated USING (auth.uid() = user_id);

REVOKE INSERT ON public.movimientos_boleto FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.movimientos_boleto TO service_role;
DROP POLICY IF EXISTS "Sistema inserta movimientos" ON public.movimientos_boleto;

REVOKE ALL ON public.qard_secuencia_municipio FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.qard_secuencia_municipio TO service_role;
DROP POLICY IF EXISTS "seq lectura autenticados" ON public.qard_secuencia_municipio;

DROP POLICY IF EXISTS "Authenticated can read all reports via base" ON public.citizen_reports;
ALTER POLICY "Authenticated can insert own report" ON public.citizen_reports TO authenticated WITH CHECK (auth.uid() = user_id);

DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = ANY(ARRAY[
      'link_producto_to_ruta_maestra', 'rpc_producto_set_geocercas_cobro',
      'rpc_registrar_punto_traza', 'rpc_route_set_paradas', 'rpc_route_set_tarifas',
      'rpc_unidad_set_geocercas_cobro', 'rpc_unidad_set_puntos_ab', 'rpc_unidad_set_waypoints',
      'qard_mi_identidad'
    ])
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f.signature);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', f.signature);
  END LOOP;
END $$;

DO $$
BEGIN
 IF has_table_privilege('authenticated','public.cuentas_boletos','UPDATE')
    OR has_table_privilege('anon','public.cuentas_boletos','INSERT')
    OR has_table_privilege('authenticated','public.movimientos_boleto','INSERT')
    OR has_table_privilege('authenticated','public.qard_secuencia_municipio','SELECT')
 THEN RAISE EXCEPTION 'Ticket balance or sequence exposure'; END IF;
 IF NOT has_table_privilege('service_role','public.cuentas_boletos','UPDATE')
    OR NOT has_table_privilege('service_role','public.movimientos_boleto','INSERT')
 THEN RAISE EXCEPTION 'Trusted ticket service regression'; END IF;
 IF NOT has_function_privilege('anon','public.get_public_routes_with_live_units(text,text,text)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.attendance_snapshot(uuid,date)','EXECUTE')
 THEN RAISE EXCEPTION 'Public transport or attendance access regression'; END IF;
END $$;