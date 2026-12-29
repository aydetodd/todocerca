CREATE TABLE public.attendance_reader_access (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid NOT NULL REFERENCES public.attendance_companies(id), member_id uuid NOT NULL UNIQUE REFERENCES public.attendance_members(id) ON DELETE CASCADE,
 label text NOT NULL, invitation_hash text, invitation_expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days', password_hash text,
 session_hash text UNIQUE, session_expires_at timestamptz, session_version integer NOT NULL DEFAULT 0, revoked_reason text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.attendance_reader_access TO service_role;
ALTER TABLE public.attendance_reader_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY reader_service_only ON public.attendance_reader_access FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE INDEX attendance_reader_company ON public.attendance_reader_access(company_id);
CREATE UNIQUE INDEX attendance_reader_invitation ON public.attendance_reader_access(invitation_hash) WHERE invitation_hash IS NOT NULL;
CREATE TABLE public.attendance_reader_attempts (
 key text PRIMARY KEY, attempts integer NOT NULL, window_start timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.attendance_reader_attempts TO service_role;
ALTER TABLE public.attendance_reader_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY reader_attempts_service_only ON public.attendance_reader_attempts FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE FUNCTION public.attendance_reader_touch() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN NEW.updated_at:=clock_timestamp(); RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.attendance_reader_touch() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER reader_touch BEFORE UPDATE ON public.attendance_reader_access FOR EACH ROW EXECUTE FUNCTION public.attendance_reader_touch();
CREATE TRIGGER reader_attempt_touch BEFORE UPDATE ON public.attendance_reader_attempts FOR EACH ROW EXECUTE FUNCTION public.attendance_reader_touch();
CREATE FUNCTION public.attendance_reader_take_attempt(_key text,_limit integer,_seconds integer) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE allowed boolean; BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' OR _key IS NULL OR length(_key)>250 OR _limit NOT BETWEEN 1 AND 3000 OR _seconds NOT BETWEEN 1 AND 86400 THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 INSERT INTO public.attendance_reader_attempts AS a(key,attempts) VALUES(_key,1) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN a.window_start<now()-make_interval(secs=>_seconds) THEN 1 ELSE a.attempts+1 END,window_start=CASE WHEN a.window_start<now()-make_interval(secs=>_seconds) THEN now() ELSE a.window_start END RETURNING attempts<=_limit INTO allowed; RETURN allowed;
 END $$;
REVOKE ALL ON FUNCTION public.attendance_reader_take_attempt(text,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_reader_take_attempt(text,integer,integer) TO service_role;
CREATE FUNCTION public.attendance_reader_manage(_company uuid,_operation text,_payload jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
 DECLARE r text; reader public.attendance_reader_access; m public.attendance_members; code text; uid uuid:=auth.uid(); result jsonb; BEGIN
 IF uid IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.attendance_companies WHERE id=_company AND reset_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Empresa no disponible' USING ERRCODE='42501'; END IF;
 r:=public.attendance_role(_company); IF r IS NULL OR r NOT IN ('owner','executive_terminal','supervisor') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF _operation='list' THEN
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'member_id',a.member_id,'label',a.label,'status',m.status,'enabled',m.enabled,'activated',a.password_hash IS NOT NULL,'invitation_expires_at',a.invitation_expires_at,'created_at',a.created_at) ORDER BY a.created_at) FROM public.attendance_reader_access a JOIN public.attendance_members m ON m.id=a.member_id WHERE a.company_id=_company AND (r='owner' OR m.invited_by=uid)),'[]'::jsonb);
 ELSIF _operation='create' THEN
 IF coalesce(length(btrim(_payload->>'label')),0) NOT BETWEEN 1 AND 120 OR _payload-'label'<>'{}'::jsonb THEN RAISE EXCEPTION 'Escribe el nombre de la terminal'; END IF;
 code:=encode(extensions.gen_random_bytes(32),'hex');
 INSERT INTO public.attendance_members(company_id,user_id,role,invited_by,status) VALUES(_company,gen_random_uuid(),'guard_terminal',uid,'pending') RETURNING * INTO m;
 INSERT INTO public.attendance_reader_access(company_id,member_id,label,invitation_hash) VALUES(_company,m.id,btrim(_payload->>'label'),encode(extensions.digest(code,'sha256'),'hex')) RETURNING * INTO reader;
 RETURN jsonb_build_object('id',reader.id,'member_id',m.id,'code',code,'invitation_expires_at',reader.invitation_expires_at);
 END IF;
 SELECT * INTO reader FROM public.attendance_reader_access WHERE id=(_payload->>'id')::uuid AND company_id=_company FOR UPDATE;
 SELECT * INTO m FROM public.attendance_members WHERE id=reader.member_id FOR UPDATE;
 IF reader.id IS NULL OR m.id IS NULL OR (r<>'owner' AND m.invited_by<>uid) THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF _operation='revoke' THEN
 IF coalesce(length(btrim(_payload->>'reason')),0) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Escribe el motivo'; END IF;
 UPDATE public.attendance_members SET status='revoked',enabled=false WHERE id=m.id;
 UPDATE public.attendance_reader_access SET session_hash=NULL,session_expires_at=NULL,invitation_hash=NULL,session_version=session_version+1,revoked_reason=btrim(_payload->>'reason') WHERE id=reader.id;
 ELSIF _operation='set_enabled' THEN
 IF m.status<>'active' OR jsonb_typeof(_payload->'enabled')<>'boolean' THEN RAISE EXCEPTION 'Terminal no activa'; END IF;
 UPDATE public.attendance_members SET enabled=(_payload->>'enabled')::boolean WHERE id=m.id;
 UPDATE public.attendance_reader_access SET session_hash=NULL,session_expires_at=NULL,session_version=session_version+1 WHERE id=reader.id;
 ELSE RAISE EXCEPTION 'Operación no permitida'; END IF;
 RETURN jsonb_build_object('ok',true);
 END $$;
REVOKE ALL ON FUNCTION public.attendance_reader_manage(uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attendance_reader_manage(uuid,text,jsonb) TO authenticated;
CREATE FUNCTION public.attendance_reader_auth(_kind text,_id uuid,_code_hash text,_password_hash text,_session_hash text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
 DECLARE a public.attendance_reader_access; m public.attendance_members; old_claims text:=current_setting('request.jwt.claims',true); result jsonb; BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM public.attendance_reader_access WHERE id=_id;
 IF a.id IS NULL THEN RAISE EXCEPTION 'Invitación o clave incorrecta' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.attendance_companies WHERE id=a.company_id AND reset_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Acceso no disponible' USING ERRCODE='42501'; END IF;
 SELECT * INTO m FROM public.attendance_members WHERE id=a.member_id FOR UPDATE;
 SELECT * INTO a FROM public.attendance_reader_access WHERE id=_id FOR UPDATE;
 IF m.id IS NULL OR m.status='revoked' OR NOT m.enabled OR _session_hash !~ '^[a-f0-9]{64}$' OR _session_hash IS NULL THEN RAISE EXCEPTION 'Acceso no disponible' USING ERRCODE='42501'; END IF;
 IF _kind='activate' THEN
 IF m.status<>'pending' OR a.password_hash IS NOT NULL OR a.invitation_hash IS DISTINCT FROM _code_hash OR a.invitation_hash IS NULL OR a.invitation_expires_at<=now() OR coalesce(_password_hash,'') NOT LIKE 'scrypt:%' THEN RAISE EXCEPTION 'Invitación o clave incorrecta' USING ERRCODE='42501'; END IF;
 UPDATE public.attendance_members SET status='active' WHERE id=m.id;
 UPDATE public.attendance_reader_access SET password_hash=_password_hash,invitation_hash=NULL WHERE id=a.id;
 ELSIF _kind='login' THEN
 IF m.status<>'active' OR a.password_hash IS DISTINCT FROM _password_hash OR a.password_hash IS NULL THEN RAISE EXCEPTION 'Invitación o clave incorrecta' USING ERRCODE='42501'; END IF;
 ELSE RAISE EXCEPTION 'Operación no permitida'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',m.user_id,'role','authenticated','is_anonymous',false)::text,true);
 IF public.attendance_role(a.company_id) IS DISTINCT FROM 'guard_terminal' THEN RAISE EXCEPTION 'Acceso no disponible' USING ERRCODE='42501'; END IF;
 UPDATE public.attendance_reader_access SET session_hash=_session_hash,session_expires_at=now()+interval '12 hours',session_version=session_version+1 WHERE id=a.id;
 result:=jsonb_build_object('id',a.id,'company',a.company_id,'label',a.label,'name',(SELECT name FROM public.attendance_companies WHERE id=a.company_id),'test_epoch',(SELECT test_epoch FROM public.attendance_companies WHERE id=a.company_id));
 PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true); RETURN result;
 END $$;
REVOKE ALL ON FUNCTION public.attendance_reader_auth(text,uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_reader_auth(text,uuid,text,text,text) TO service_role;
CREATE FUNCTION public.attendance_reader_call(_session_hash text,_operation text,_payload jsonb DEFAULT '{}'::jsonb,_key uuid DEFAULT gen_random_uuid()) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
 DECLARE a public.attendance_reader_access; m public.attendance_members; old_claims text:=current_setting('request.jwt.claims',true); result jsonb; c public.attendance_companies; BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' OR _session_hash IS NULL OR _session_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Inicia sesión de terminal' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM public.attendance_reader_access WHERE session_hash=_session_hash;
 IF a.id IS NULL THEN RAISE EXCEPTION 'Tu acceso de terminal terminó' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM public.attendance_companies WHERE id=a.company_id AND reset_at IS NULL FOR UPDATE;
 SELECT * INTO m FROM public.attendance_members WHERE id=a.member_id FOR UPDATE;
 SELECT * INTO a FROM public.attendance_reader_access WHERE id=a.id FOR UPDATE;
 IF c.id IS NULL OR m.id IS NULL OR a.session_hash IS DISTINCT FROM _session_hash OR a.session_expires_at<=now() OR m.status<>'active' OR NOT m.enabled THEN RAISE EXCEPTION 'Tu acceso de terminal terminó' USING ERRCODE='42501'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',m.user_id,'role','authenticated','is_anonymous',false)::text,true);
 IF public.attendance_role(a.company_id) IS DISTINCT FROM 'guard_terminal' THEN RAISE EXCEPTION 'Tu acceso de terminal terminó' USING ERRCODE='42501'; END IF;
 IF _operation='bootstrap' THEN result:=jsonb_build_object('id',a.id,'company',a.company_id,'label',a.label,'name',c.name,'test_epoch',c.test_epoch,'now',now());
 ELSIF _operation='logout' THEN UPDATE public.attendance_reader_access SET session_hash=NULL,session_expires_at=NULL,session_version=session_version+1 WHERE id=a.id; result:=jsonb_build_object('ok',true);
 ELSIF _operation='position' THEN
 IF _payload-ARRAY['latitude','longitude','accuracy']<>'{}'::jsonb OR ((_payload->>'latitude') IS NOT NULL AND ((_payload->>'latitude')::double precision NOT BETWEEN -90 AND 90 OR (_payload->>'longitude') IS NULL OR (_payload->>'longitude')::double precision NOT BETWEEN -180 AND 180)) THEN RAISE EXCEPTION 'Ubicación inválida'; END IF;
 result:=public.attendance_terminal_position(a.company_id,(_payload->>'latitude')::double precision,(_payload->>'longitude')::double precision,(_payload->>'accuracy')::double precision);
 ELSIF _operation='presence' THEN
 IF _payload-'day'<>'{}'::jsonb THEN RAISE EXCEPTION 'Datos no permitidos'; END IF; result:=public.attendance_presence_snapshot(a.company_id,coalesce((_payload->>'day')::date,(now() AT TIME ZONE 'America/Hermosillo')::date));
 ELSIF _operation='anomalies' THEN
 IF _payload-'day'<>'{}'::jsonb THEN RAISE EXCEPTION 'Datos no permitidos'; END IF; result:=public.attendance_anomalies_snapshot(a.company_id,coalesce((_payload->>'day')::date,(now() AT TIME ZONE 'America/Hermosillo')::date));
 ELSIF _operation IN ('scan','verify_presence','resolve_anomaly') THEN
 IF _operation='scan' AND (_payload-ARRAY['qr','action','_test_epoch']<>'{}'::jsonb OR coalesce(_payload->>'action','') NOT IN ('entry','exit','break','return','rest_start','rest_end')) THEN RAISE EXCEPTION 'Acción no permitida' USING ERRCODE='42501'; END IF;
 IF _operation='verify_presence' AND _payload-ARRAY['qr','shift_id','scheduled_at','_test_epoch']<>'{}'::jsonb THEN RAISE EXCEPTION 'Datos no permitidos' USING ERRCODE='42501'; END IF;
 IF _operation='resolve_anomaly' AND _payload-ARRAY['qr','anomaly_id','result','_test_epoch']<>'{}'::jsonb THEN RAISE EXCEPTION 'Datos no permitidos' USING ERRCODE='42501'; END IF;
 result:=public.attendance_command(a.company_id,_operation,_payload,_key);
 ELSE RAISE EXCEPTION 'La terminal solo tiene acceso al lector' USING ERRCODE='42501'; END IF;
 PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true); RETURN result;
 END $$;
REVOKE ALL ON FUNCTION public.attendance_reader_call(text,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_reader_call(text,text,jsonb,uuid) TO service_role;