ALTER FUNCTION attendance_private.policy_json(public.attendance_companies) SET search_path = public;
DO $$
DECLARE cid uuid; v0 int; v1 int; n int;
BEGIN
 SELECT id, policy_version INTO cid, v0 FROM public.attendance_companies LIMIT 1;
 IF cid IS NULL THEN RETURN; END IF;
 BEGIN
  UPDATE public.attendance_companies SET name=name WHERE id=cid;
  SELECT policy_version INTO v1 FROM public.attendance_companies WHERE id=cid;
  IF v1<>v0 THEN RAISE EXCEPTION 'FAIL: cambio sin política subió versión'; END IF;
  UPDATE public.attendance_companies SET entry_grace_minutes = CASE WHEN entry_grace_minutes=7 THEN 8 ELSE 7 END WHERE id=cid;
  SELECT policy_version INTO v1 FROM public.attendance_companies WHERE id=cid;
  SELECT count(*) INTO n FROM public.attendance_policy_versions WHERE company_id=cid AND version=v1;
  IF v1<>v0+1 OR n<>1 THEN RAISE EXCEPTION 'FAIL: versión no creada'; END IF;
  RAISE EXCEPTION 'ROLLBACK_OK';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM<>'ROLLBACK_OK' THEN RAISE; END IF;
 END;
END $$;