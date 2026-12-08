DO $$ DECLARE def text; BEGIN
 def := pg_get_functiondef('public.attendance_credit_slots(uuid,uuid,text,integer,bigint)'::regprocedure);
 IF position('_amount IS DISTINCT FROM _quantity::bigint*7500' IN def)=0 THEN RAISE EXCEPTION 'No coincide la validación vigente'; END IF;
 def := replace(def, '_amount IS DISTINCT FROM _quantity::bigint*7500', '(_amount IS NULL OR _amount NOT IN (0,_quantity::bigint*7500))');
 EXECUTE def;
END $$;
REVOKE ALL ON FUNCTION public.attendance_credit_slots(uuid,uuid,text,integer,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_credit_slots(uuid,uuid,text,integer,bigint) TO service_role;
COMMENT ON FUNCTION public.attendance_credit_slots(uuid,uuid,text,integer,bigint) IS 'Service-only credit after Stripe verification: full price or zero for the approved attendance test coupon; stores actual paid amount and deduplicates by session.';