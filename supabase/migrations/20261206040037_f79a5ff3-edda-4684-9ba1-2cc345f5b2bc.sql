DO $$ DECLARE ids uuid[]; company uuid:=gen_random_uuid(); member uuid:=gen_random_uuid(); notice uuid:=gen_random_uuid(); visible bigint; BEGIN
SELECT array_agg(user_id) INTO ids FROM (SELECT DISTINCT user_id FROM public.profiles WHERE user_id IS NOT NULL AND user_id<>'00000000-0000-0000-0000-000000000001'::uuid LIMIT 2) p;
IF array_length(ids,1)<2 THEN RAISE EXCEPTION 'Two accounts required'; END IF;
BEGIN
INSERT INTO public.attendance_companies(id,owner_id,name) VALUES(company,ids[1],'Temporary notice isolation check');
INSERT INTO public.attendance_members(id,company_id,user_id,role,status,invited_by) VALUES(member,company,ids[2],'executive_terminal','active',ids[1]);
INSERT INTO public.messages(id,sender_id,receiver_id,message,source_company_id) VALUES(notice,'00000000-0000-0000-0000-000000000001',ids[2],'Temporary company notice',company);
PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',ids[2],'role','authenticated','is_anonymous',false)::text,true); EXECUTE 'SET LOCAL ROLE authenticated';
SELECT count(*) INTO visible FROM public.messages WHERE id=notice; IF visible<>1 THEN RAISE EXCEPTION 'Active RH cannot read its notice'; END IF;
EXECUTE 'RESET ROLE'; UPDATE public.attendance_members SET status='revoked' WHERE id=member;
EXECUTE 'SET LOCAL ROLE authenticated'; SELECT count(*) INTO visible FROM public.messages WHERE id=notice; IF visible<>0 THEN RAISE EXCEPTION 'Revoked RH can still read company notice'; END IF;
EXECUTE 'RESET ROLE';
IF public.attendance_role(company) IS NOT NULL THEN RAISE EXCEPTION 'Revoked RH retains attendance role'; END IF;
PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
IF public.attendance_role(company)<>'owner' THEN RAISE EXCEPTION 'Owner lost role'; END IF;
RAISE EXCEPTION USING ERRCODE='Z0001',MESSAGE='Isolation checks passed; rollback fixtures';
EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL; END;
IF EXISTS(SELECT 1 FROM public.attendance_companies WHERE id=company) OR EXISTS(SELECT 1 FROM public.messages WHERE id=notice) THEN RAISE EXCEPTION 'Fixtures retained'; END IF;
END $$;