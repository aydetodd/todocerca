CREATE TABLE public.attendance_anomalies (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid NOT NULL REFERENCES public.attendance_companies(id) ON DELETE CASCADE,
 employee_id uuid NOT NULL REFERENCES public.attendance_employees(id) ON DELETE CASCADE, other_employee_id uuid NOT NULL REFERENCES public.attendance_employees(id) ON DELETE CASCADE,
 event_id uuid NOT NULL REFERENCES public.attendance_events(id) ON DELETE CASCADE, previous_event_id uuid NOT NULL REFERENCES public.attendance_events(id) ON DELETE CASCADE,
 gap_seconds numeric NOT NULL, occurrences integer NOT NULL DEFAULT 1, pair_key text NOT NULL, week_start date NOT NULL,
 occurred_at timestamptz NOT NULL, workday date NOT NULL, employee_snapshot jsonb NOT NULL, other_snapshot jsonb NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','absent')),
 resolved_at timestamptz, resolved_by uuid, resolution jsonb, is_test boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(), updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
GRANT SELECT ON public.attendance_anomalies TO authenticated;
GRANT ALL ON public.attendance_anomalies TO service_role;
ALTER TABLE public.attendance_anomalies ENABLE ROW LEVEL SECURITY;
CREATE POLICY anomaly_readers ON public.attendance_anomalies FOR SELECT TO authenticated USING (NOT coalesce((auth.jwt()->>'is_anonymous')::boolean,false) AND public.attendance_role(company_id) IN ('owner','executive_terminal','guard_terminal'));
CREATE UNIQUE INDEX attendance_anomaly_event_once ON public.attendance_anomalies(company_id,event_id);
CREATE INDEX attendance_anomaly_company_day ON public.attendance_anomalies(company_id,workday,status);
CREATE INDEX attendance_anomaly_pair_week ON public.attendance_anomalies(company_id,pair_key,week_start);
CREATE TRIGGER anomaly_company_touch AFTER INSERT OR UPDATE ON public.attendance_anomalies FOR EACH ROW EXECUTE FUNCTION public.attendance_touch_company();

CREATE OR REPLACE FUNCTION attendance_private.anomaly_rules() RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT jsonb_build_object('gap_seconds',2.0,'repeat_count',3) $$;
REVOKE ALL ON FUNCTION attendance_private.anomaly_rules() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.anomaly_rules() TO service_role;

CREATE OR REPLACE FUNCTION attendance_private.detect_scan_anomaly() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_gap numeric; v_prev public.attendance_events; v_pair text; v_week date; v_hits integer;
BEGIN
 BEGIN
  IF NEW.is_test THEN RETURN NULL; END IF;
  SELECT * INTO v_prev FROM public.attendance_events WHERE company_id=NEW.company_id AND occurred_at<=NEW.occurred_at AND id<>NEW.id ORDER BY occurred_at DESC, id DESC LIMIT 1;
  IF v_prev.id IS NULL OR v_prev.employee_id=NEW.employee_id THEN RETURN NULL; END IF;
  v_gap:=abs(extract(epoch FROM (NEW.occurred_at - v_prev.occurred_at)));
  IF v_gap >= (attendance_private.anomaly_rules()->>'gap_seconds')::numeric THEN RETURN NULL; END IF;
  v_week:=(NEW.occurred_at AT TIME ZONE 'America/Hermosillo')::date - (extract(isodow FROM (NEW.occurred_at AT TIME ZONE 'America/Hermosillo'))::integer - 1);
  v_pair:=least(NEW.employee_id, v_prev.employee_id)::text || '-' || greatest(NEW.employee_id, v_prev.employee_id)::text;
  SELECT count(*) INTO v_hits FROM public.attendance_anomalies WHERE company_id=NEW.company_id AND pair_key=v_pair AND week_start=v_week;
  INSERT INTO public.attendance_anomalies(company_id,employee_id,other_employee_id,event_id,previous_event_id,gap_seconds,occurrences,pair_key,week_start,occurred_at,workday,employee_snapshot,other_snapshot,is_test)
  VALUES(NEW.company_id,NEW.employee_id,v_prev.employee_id,NEW.id,v_prev.id,v_gap,v_hits+1,v_pair,v_week,NEW.occurred_at,(NEW.occurred_at AT TIME ZONE 'America/Hermosillo')::date,NEW.employee_snapshot,v_prev.employee_snapshot,false)
  ON CONFLICT (company_id,event_id) DO NOTHING;
  RETURN NULL;
 EXCEPTION WHEN OTHERS THEN RETURN NULL;
 END;
END $$;
REVOKE ALL ON FUNCTION attendance_private.detect_scan_anomaly() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER attendance_scan_anomaly AFTER INSERT ON public.attendance_events FOR EACH ROW EXECUTE FUNCTION attendance_private.detect_scan_anomaly();

CREATE OR REPLACE FUNCTION attendance_private.anomalies_snapshot(_company uuid,_day date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE r text := public.attendance_role(_company); v_rows jsonb;
BEGIN
 IF r IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) OR r NOT IN ('owner','executive_terminal','guard_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF _day IS NULL THEN RAISE EXCEPTION 'Elige una fecha'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'employee',jsonb_build_object('id',a.employee_id,'name',a.employee_snapshot->>'name','position',a.employee_snapshot->>'position','department',a.employee_snapshot->>'department'),'other',jsonb_build_object('id',a.other_employee_id,'name',a.other_snapshot->>'name','position',a.other_snapshot->>'position','department',a.other_snapshot->>'department'),'gap_seconds',a.gap_seconds,'occurrences',a.occurrences,'repeat_count',(attendance_private.anomaly_rules()->>'repeat_count')::integer,'occurred_at',a.occurred_at,'status',a.status,'resolved_at',a.resolved_at) ORDER BY (a.status='pending') DESC, a.occurred_at DESC),'[]'::jsonb) INTO v_rows
 FROM public.attendance_anomalies a WHERE a.company_id=_company AND a.workday=_day AND a.is_test=false;
 RETURN jsonb_build_object('now',now(),'anomalies',v_rows);
END $$;
REVOKE ALL ON FUNCTION attendance_private.anomalies_snapshot(uuid,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.anomalies_snapshot(uuid,date) TO authenticated;

CREATE OR REPLACE FUNCTION public.attendance_anomalies_snapshot(_company uuid,_day date) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT attendance_private.anomalies_snapshot(_company,_day) $$;
REVOKE ALL ON FUNCTION public.attendance_anomalies_snapshot(uuid,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attendance_anomalies_snapshot(uuid,date) TO authenticated;

CREATE OR REPLACE FUNCTION attendance_private.anomaly_command(_company uuid,_operation text,_payload jsonb,_key uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE r text; old public.attendance_receipts; an public.attendance_anomalies; emp public.attendance_employees; member public.attendance_members; stamp timestamptz := clock_timestamp(); res jsonb; prev text;
BEGIN
 IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 IF _payload IS NULL OR _key IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
 PERFORM 1 FROM public.attendance_companies WHERE id=_company FOR UPDATE;
 r:=public.attendance_role(_company);
 IF r IS NULL THEN RAISE EXCEPTION 'Acceso revocado' USING ERRCODE='42501'; END IF;
 IF _operation<>'resolve_anomaly' OR r NOT IN ('owner','executive_terminal','guard_terminal') THEN RAISE EXCEPTION 'Sin permiso para esta verificación' USING ERRCODE='42501'; END IF;
 SELECT * INTO old FROM public.attendance_receipts WHERE actor_id=auth.uid() AND operation_key=_key;
 IF FOUND THEN IF old.company_id<>_company OR old.operation<>_operation OR old.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF; RETURN old.result; END IF;
 SELECT * INTO an FROM public.attendance_anomalies WHERE id=(_payload->>'anomaly_id')::uuid AND company_id=_company FOR UPDATE;
 IF an.id IS NULL THEN RAISE EXCEPTION 'Alerta no disponible'; END IF;
 IF an.status<>'pending' THEN RAISE EXCEPTION 'Esta alerta ya fue comprobada'; END IF;
 IF _payload->>'result'='verified' THEN
  IF coalesce(_payload->>'qr','') !~ '^[0-9]{16}$' THEN RAISE EXCEPTION 'Escanea un gafete de asistencia'; END IF;
  SELECT e.* INTO emp FROM public.attendance_employees e JOIN public.attendance_slots s ON s.id=e.slot_id AND s.company_id=_company WHERE e.company_id=_company AND e.status='active' AND e.enabled AND s.enabled AND s.card_number=_payload->>'qr' AND e.id IN (an.employee_id,an.other_employee_id) FOR UPDATE OF e;
  IF emp.id IS NULL THEN RAISE EXCEPTION 'Ese gafete no corresponde a esta alerta'; END IF;
  SELECT * INTO member FROM public.attendance_members WHERE company_id=_company AND user_id=auth.uid() AND role='guard_terminal' AND status='active' AND enabled;
  IF member.id IS NOT NULL AND member.geofence_lat IS NOT NULL THEN
   IF member.last_position_at IS NULL OR member.last_position_at<stamp-interval '2 minutes' OR member.last_lat IS NULL OR member.last_lng IS NULL THEN RAISE EXCEPTION 'La terminal no tiene ubicación reciente. Activa el GPS.'; END IF;
   IF public.attendance_distance_m(member.geofence_lat,member.geofence_lng,member.last_lat,member.last_lng)>member.geofence_radius_m THEN RAISE EXCEPTION 'Terminal fuera de la geocerca. No se registró.'; END IF;
  END IF;
  UPDATE public.attendance_anomalies SET status='verified', resolved_at=stamp, resolved_by=auth.uid(), resolution=jsonb_build_object('name',emp.name,'position',emp.position,'department',emp.department,'member_id',member.id,'latitude',member.last_lat,'longitude',member.last_lng), updated_at=stamp WHERE id=an.id;
  res:=jsonb_build_object('ok',true,'status','verified','name',emp.name,'occurred_at',stamp);
 ELSIF _payload->>'result'='absent' THEN
  UPDATE public.attendance_anomalies SET status='absent', resolved_at=stamp, resolved_by=auth.uid(), resolution=jsonb_build_object('note','Ausente en puesto'), updated_at=stamp WHERE id=an.id;
  res:=jsonb_build_object('ok',true,'status','absent','occurred_at',stamp);
 ELSE RAISE EXCEPTION 'Resultado inválido'; END IF;
 SELECT hash INTO prev FROM public.attendance_audit WHERE company_id=_company ORDER BY created_at DESC, id DESC LIMIT 1;
 INSERT INTO public.attendance_audit(company_id,actor_id,operation,payload,previous_hash,hash,created_at) VALUES(_company,auth.uid(),_operation,_payload,prev,encode(digest(coalesce(prev,'')||_company::text||auth.uid()::text||_operation||_payload::text||stamp::text,'sha256'),'hex'),stamp);
 INSERT INTO public.attendance_receipts(company_id,actor_id,operation_key,operation,payload,result) VALUES(_company,auth.uid(),_key,_operation,_payload,res);
 RETURN res;
END $$;
REVOKE ALL ON FUNCTION attendance_private.anomaly_command(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;

DO $patch$
DECLARE original text; modified text;
BEGIN
 original:=pg_get_functiondef('attendance_private.dispatch_without_time_bank(uuid,text,jsonb,uuid)'::regprocedure);
 modified:=replace(original,$old$IF _operation IN ('verify_presence','save_presence_times') THEN RETURN attendance_private.presence_command(_company,_operation,_payload,_key); END IF;$old$,$new$IF _operation IN ('verify_presence','save_presence_times') THEN RETURN attendance_private.presence_command(_company,_operation,_payload,_key); END IF;
IF _operation='resolve_anomaly' THEN RETURN attendance_private.anomaly_command(_company,_operation,_payload,_key); END IF;$new$);
 IF modified=original THEN RAISE EXCEPTION 'No se encontró el bloqueo previo de revisiones de presencia'; END IF;
 EXECUTE modified;
END
$patch$;