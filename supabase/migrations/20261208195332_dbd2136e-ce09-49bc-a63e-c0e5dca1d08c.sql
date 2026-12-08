DO $migration$
DECLARE original text; updated text;
BEGIN
 original := pg_get_functiondef('public.attendance_credit_slots(uuid,uuid,text,integer,bigint)'::regprocedure);
 updated := replace(original, '_amount NOT IN (0,_quantity::bigint*7500)', '_amount NOT IN (0,_quantity::bigint*7500,_quantity::bigint*15000)');
 IF updated = original THEN RAISE EXCEPTION 'No se encontró la validación esperada de precio'; END IF;
 EXECUTE updated;
END $migration$;
REVOKE ALL ON FUNCTION public.attendance_credit_slots(uuid,uuid,text,integer,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_credit_slots(uuid,uuid,text,integer,bigint) TO service_role;