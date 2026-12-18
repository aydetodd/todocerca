CREATE OR REPLACE FUNCTION attendance_private.anomaly_role_allowed(_role text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT coalesce(_role IN ('owner','executive_terminal','supervisor','guard_terminal'),false) $$;
REVOKE ALL ON FUNCTION attendance_private.anomaly_role_allowed(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION attendance_private.anomaly_role_allowed(text) TO authenticated,service_role;
DO $patch$
DECLARE original text; modified text;
BEGIN
 original:=pg_get_functiondef('attendance_private.anomalies_snapshot(uuid,date)'::regprocedure);
 modified:=replace(original, 'r NOT IN (''owner'',''executive_terminal'',''guard_terminal'')','NOT attendance_private.anomaly_role_allowed(r)');
 IF modified=original THEN RAISE EXCEPTION 'No se encontró el permiso de lectura de anomalías'; END IF;
 EXECUTE modified;
 original:=pg_get_functiondef('attendance_private.anomaly_command(uuid,text,jsonb,uuid)'::regprocedure);
 modified:=replace(original, 'r NOT IN (''owner'',''executive_terminal'',''guard_terminal'')','NOT attendance_private.anomaly_role_allowed(r)');
 IF modified=original THEN RAISE EXCEPTION 'No se encontró el permiso de comprobación de anomalías'; END IF;
 EXECUTE modified;
END $patch$;
DROP POLICY IF EXISTS anomaly_readers ON public.attendance_anomalies;
CREATE POLICY anomaly_readers ON public.attendance_anomalies FOR SELECT TO authenticated USING (NOT coalesce((auth.jwt()->>'is_anonymous')::boolean,false) AND attendance_private.anomaly_role_allowed(public.attendance_role(company_id)));
DO $tests$
DECLARE r text;
BEGIN
 FOREACH r IN ARRAY ARRAY['owner','executive_terminal','supervisor','guard_terminal'] LOOP
  IF NOT attendance_private.anomaly_role_allowed(r) THEN RAISE EXCEPTION 'El rol activo % debe poder comprobar',r; END IF;
 END LOOP;
 IF attendance_private.anomaly_role_allowed(NULL) OR attendance_private.anomaly_role_allowed('user') OR attendance_private.anomaly_role_allowed('') THEN RAISE EXCEPTION 'Se permitió un rol ajeno'; END IF;
 IF position('NOT attendance_private.anomaly_role_allowed(r)' IN pg_get_functiondef('attendance_private.anomalies_snapshot(uuid,date)'::regprocedure))=0 OR position('NOT attendance_private.anomaly_role_allowed(r)' IN pg_get_functiondef('attendance_private.anomaly_command(uuid,text,jsonb,uuid)'::regprocedure))=0 THEN RAISE EXCEPTION 'El permiso compartido no llegó a las dos operaciones'; END IF;
END $tests$;