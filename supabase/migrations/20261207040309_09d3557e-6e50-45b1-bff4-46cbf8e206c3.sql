DO $migration$
DECLARE body text; original text;
BEGIN
 body:=pg_get_functiondef('attendance_private.dispatch(uuid,text,jsonb,uuid)'::regprocedure); original:=body;
 body:=replace(body,$old$_operation NOT IN ('update_employee','save_lot')$old$,$new$_operation NOT IN ('update_employee','save_lot','update_company')$new$);
 body:=replace(body,$old$IF r IS NULL OR r NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;$old$,$new$IF r IS NULL OR r NOT IN ('owner','executive_terminal') OR (_operation='update_company' AND r<>'owner') THEN RAISE EXCEPTION 'Solo el Apoderado puede cambiar los datos de empresa' USING ERRCODE='42501'; END IF;$new$);
 body:=replace(body,$old$IF _operation='save_lot' THEN$old$,$new$IF _operation='update_company' THEN
  UPDATE public.attendance_companies SET name=trim(_payload->>'name'),rfc=upper(trim(_payload->>'rfc')),address=trim(_payload->>'address') WHERE id=_company AND owner_id=auth.uid() RETURNING id INTO target;
  IF target IS NULL THEN RAISE EXCEPTION 'Empresa no disponible' USING ERRCODE='42501'; END IF;
  res:=jsonb_build_object('id',target,'ok',true);
 ELSIF _operation='save_lot' THEN$new$);
 IF body=original OR strpos(body,'SET name=trim(_payload')=0 THEN RAISE EXCEPTION 'Company editor patch incomplete'; END IF; EXECUTE body;
 body:=pg_get_functiondef('attendance_private.snapshot_full(uuid,date)'::regprocedure); original:=body;
 body:=replace(body,$old$RETURN res||jsonb_build_object('lots'$old$,$new$RETURN res||CASE WHEN res->>'role'='owner' THEN jsonb_build_object('company_data',(SELECT jsonb_build_object('name',c.name,'rfc',c.rfc,'address',c.address) FROM public.attendance_companies c WHERE c.id=_company AND c.owner_id=auth.uid())) ELSE '{}'::jsonb END||jsonb_build_object('lots'$new$);
 IF body=original THEN RAISE EXCEPTION 'Company snapshot patch incomplete'; END IF; EXECUTE body;
END $migration$;
CREATE OR REPLACE FUNCTION public.attendance_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF TG_OP='DELETE' AND TG_TABLE_NAME IN ('attendance_audit','attendance_receipts') AND current_user IN ('postgres','supabase_admin','service_role') AND current_setting('attendance.cleanup_company',true)='7f21665d-1d3b-4984-906b-dd5538c00389' AND OLD.company_id='7f21665d-1d3b-4984-906b-dd5538c00389'::uuid AND NOT EXISTS(SELECT 1 FROM public.attendance_events WHERE company_id=OLD.company_id) AND NOT EXISTS(SELECT 1 FROM public.attendance_employees WHERE company_id=OLD.company_id) THEN RETURN OLD; END IF;
 RAISE EXCEPTION 'Attendance history is immutable';
END $$;
REVOKE ALL ON FUNCTION public.attendance_immutable() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_immutable() TO service_role;