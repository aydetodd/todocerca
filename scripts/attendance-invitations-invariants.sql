-- Real command/acceptance checks with a full rollback; no messages or members retained.
BEGIN;
DO $$
DECLARE owner_user uuid; supervisor_user uuid; terminal_user uuid; direct_user uuid; company uuid; result jsonb; denied boolean;
BEGIN
 SELECT p.user_id INTO owner_user FROM public.profiles p WHERE NOT EXISTS(SELECT 1 FROM public.qard_sub_qr q WHERE q.titular_user_id=p.user_id) AND NOT EXISTS(SELECT 1 FROM public.attendance_companies c WHERE c.owner_id=p.user_id) LIMIT 1;
 SELECT user_id INTO supervisor_user FROM public.profiles WHERE user_id<>owner_user AND coalesce(nullif(telefono,''),nullif(phone,'')) IS NOT NULL LIMIT 1;
 SELECT user_id INTO terminal_user FROM public.profiles WHERE user_id NOT IN(owner_user,supervisor_user) AND coalesce(nullif(telefono,''),nullif(phone,'')) IS NOT NULL LIMIT 1;
 SELECT user_id INTO direct_user FROM public.profiles WHERE user_id NOT IN(owner_user,supervisor_user,terminal_user) AND coalesce(nullif(telefono,''),nullif(phone,'')) IS NOT NULL LIMIT 1;
 IF direct_user IS NULL THEN RAISE EXCEPTION 'Four registered accounts required'; END IF;
 PERFORM set_config('request.jwt.claim.sub',owner_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'is_anonymous',false)::text,true);
 result:=public.attendance_command(NULL,'create_company','{"name":"QA invitation cascade","holder_name":"Titular QA","rfc":"AAA010101AA0","address":"Calle QA 1"}',gen_random_uuid());company:=(result->>'id')::uuid;
 PERFORM public.attendance_command(company,'invite',jsonb_build_object('role','supervisor','phone',(SELECT coalesce(nullif(telefono,''),phone) FROM profiles WHERE user_id=supervisor_user)),gen_random_uuid());
 PERFORM public.attendance_command(company,'invite',jsonb_build_object('role','guard_terminal','phone',(SELECT coalesce(nullif(telefono,''),phone) FROM profiles WHERE user_id=direct_user)),gen_random_uuid());
 IF EXISTS(SELECT 1 FROM attendance_members WHERE company_id=company AND role='executive_terminal') OR (SELECT count(*) FROM attendance_members WHERE company_id=company AND invited_by=owner_user AND status='pending')<>2 THEN RAISE EXCEPTION 'Owner cannot skip RH'; END IF;
 PERFORM set_config('request.jwt.claim.sub',supervisor_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',supervisor_user,'is_anonymous',false)::text,true);
 PERFORM public.attendance_command(company,'accept_invite','{}',gen_random_uuid());
 IF public.attendance_role(company)<>'supervisor' THEN RAISE EXCEPTION 'Supervisor acceptance failed'; END IF;
 denied:=false; BEGIN PERFORM public.attendance_command(company,'invite','{"role":"executive_terminal","phone":"1234567890"}',gen_random_uuid()); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Upward invitation accepted'; END IF;
 PERFORM public.attendance_command(company,'invite',jsonb_build_object('role','guard_terminal','phone',(SELECT coalesce(nullif(telefono,''),phone) FROM profiles WHERE user_id=terminal_user)),gen_random_uuid());
 PERFORM set_config('request.jwt.claim.sub',terminal_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',terminal_user,'is_anonymous',false)::text,true);
 PERFORM public.attendance_command(company,'accept_invite','{}',gen_random_uuid());
 IF public.attendance_role(company)<>'guard_terminal' THEN RAISE EXCEPTION 'Terminal acceptance failed'; END IF;
 PERFORM set_config('request.jwt.claim.sub',owner_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_user,'is_anonymous',false)::text,true);
 PERFORM public.attendance_command(company,'revoke',jsonb_build_object('id',(SELECT id FROM attendance_members WHERE company_id=company AND user_id=supervisor_user),'reason','QA cascade'),gen_random_uuid());
 IF EXISTS(SELECT 1 FROM attendance_members WHERE company_id=company AND user_id IN(supervisor_user,terminal_user) AND (status<>'revoked' OR enabled)) THEN RAISE EXCEPTION 'Cascade left descendant access'; END IF;
 IF NOT EXISTS(SELECT 1 FROM attendance_members WHERE company_id=company AND user_id=direct_user AND status='pending') THEN RAISE EXCEPTION 'Unrelated direct invitation was revoked'; END IF;
END $$;
ROLLBACK;