DO $$
DECLARE ids uuid[]; sample uuid:=gen_random_uuid(); original timestamptz; receipt timestamptz; visible bigint;
BEGIN
  SELECT array_agg(user_id) INTO ids FROM (SELECT DISTINCT user_id FROM public.profiles WHERE user_id<>'00000000-0000-0000-0000-000000000001'::uuid AND user_id IS NOT NULL LIMIT 3) p;
  IF array_length(ids,1)<3 THEN RAISE EXCEPTION 'Three existing accounts are required for isolation checks'; END IF;
  BEGIN
    INSERT INTO public.messages(id,sender_id,receiver_id,message,created_at) VALUES(sample,ids[1],ids[2],'Temporary invariant check','2000-01-01');
    SELECT created_at INTO original FROM public.messages WHERE id=sample;
    IF original<'2026-01-01'::timestamptz THEN RAISE EXCEPTION 'Client timestamp was accepted'; END IF;
    BEGIN UPDATE public.messages SET message='changed' WHERE id=sample; RAISE EXCEPTION 'Mutable message'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Message history is immutable' THEN RAISE; END IF; END;
    BEGIN UPDATE public.messages SET created_at=now()-interval '1 year' WHERE id=sample; RAISE EXCEPTION 'Mutable timestamp'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Message history is immutable' THEN RAISE; END IF; END;
    BEGIN UPDATE public.messages SET source_company_id=gen_random_uuid() WHERE id=sample; RAISE EXCEPTION 'Mutable scope'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Message history is immutable' THEN RAISE; END IF; END;
    UPDATE public.messages SET is_read=true WHERE id=sample;
    SELECT read_at INTO receipt FROM public.messages WHERE id=sample;
    IF receipt IS NULL THEN RAISE EXCEPTION 'Missing read timestamp'; END IF;
    UPDATE public.messages SET is_read=true,read_at='2000-01-01' WHERE id=sample;
    IF (SELECT read_at FROM public.messages WHERE id=sample) IS DISTINCT FROM receipt THEN RAISE EXCEPTION 'Mutable read receipt'; END IF;
    BEGIN UPDATE public.messages SET is_read=false WHERE id=sample; RAISE EXCEPTION 'Read receipt reversed'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Read receipts cannot be undone' THEN RAISE; END IF; END;
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',ids[3],'role','authenticated','is_anonymous',false)::text,true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    SELECT count(*) INTO visible FROM public.messages WHERE id=sample;
    IF visible<>0 THEN RAISE EXCEPTION 'Third account can read the conversation'; END IF;
    BEGIN INSERT INTO public.messages(sender_id,receiver_id,message) VALUES(ids[1],ids[2],'spoof'); RAISE EXCEPTION 'Sender spoofing was accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    EXECUTE 'RESET ROLE';
    RAISE EXCEPTION USING ERRCODE='Z0001',MESSAGE='All messaging checks passed; rollback temporary rows';
  EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
  END;
  IF EXISTS(SELECT 1 FROM public.messages WHERE id=sample) THEN RAISE EXCEPTION 'Temporary message was retained'; END IF;
END $$;
