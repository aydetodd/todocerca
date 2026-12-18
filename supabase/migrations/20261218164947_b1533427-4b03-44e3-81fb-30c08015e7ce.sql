ALTER TABLE public.attendance_companies ADD COLUMN anomaly_gap_seconds numeric NOT NULL DEFAULT 2.0;

DROP FUNCTION IF EXISTS attendance_private.anomaly_rules();
CREATE OR REPLACE FUNCTION attendance_private.anomaly_rules(_company uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT jsonb_build_object('gap_seconds', coalesce(c.anomaly_gap_seconds,2.0), 'repeat_count', 3) FROM public.attendance_companies c WHERE c.id=_company $$;
REVOKE ALL ON FUNCTION attendance_private.anomaly_rules(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.anomaly_rules(uuid) TO service_role;

CREATE OR REPLACE FUNCTION attendance_private.detect_scan_anomaly() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_gap numeric; v_prev public.attendance_events; v_pair text; v_week date; v_hits integer;
BEGIN
 BEGIN
  IF NEW.is_test THEN RETURN NULL; END IF;
  SELECT * INTO v_prev FROM public.attendance_events WHERE company_id=NEW.company_id AND occurred_at<=NEW.occurred_at AND id<>NEW.id ORDER BY occurred_at DESC, id DESC LIMIT 1;
  IF v_prev.id IS NULL OR v_prev.employee_id=NEW.employee_id THEN RETURN NULL; END IF;
  v_gap:=abs(extract(epoch FROM (NEW.occurred_at - v_prev.occurred_at)));
  IF v_gap >= coalesce((attendance_private.anomaly_rules(NEW.company_id)->>'gap_seconds')::numeric,2.0) THEN RETURN NULL; END IF;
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

CREATE OR REPLACE FUNCTION attendance_private.anomalies_snapshot(_company uuid,_day date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE r text := public.attendance_role(_company); v_rows jsonb;
BEGIN
 IF r IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) OR r NOT IN ('owner','executive_terminal','guard_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF _day IS NULL THEN RAISE EXCEPTION 'Elige una fecha'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'employee',jsonb_build_object('id',a.employee_id,'name',a.employee_snapshot->>'name','position',a.employee_snapshot->>'position','department',a.employee_snapshot->>'department'),'other',jsonb_build_object('id',a.other_employee_id,'name',a.other_snapshot->>'name','position',a.other_snapshot->>'position','department',a.other_snapshot->>'department'),'gap_seconds',a.gap_seconds,'occurrences',a.occurrences,'repeat_count',(attendance_private.anomaly_rules(_company)->>'repeat_count')::integer,'occurred_at',a.occurred_at,'status',a.status,'resolved_at',a.resolved_at) ORDER BY (a.status='pending') DESC, a.occurred_at DESC),'[]'::jsonb) INTO v_rows
 FROM public.attendance_anomalies a WHERE a.company_id=_company AND a.workday=_day AND a.is_test=false;
 RETURN jsonb_build_object('now',now(),'anomalies',v_rows,'gap_seconds',coalesce((attendance_private.anomaly_rules(_company)->>'gap_seconds')::numeric,2.0));
END $$;
REVOKE ALL ON FUNCTION attendance_private.anomalies_snapshot(uuid,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.anomalies_snapshot(uuid,date) TO authenticated;

DO $patch$
DECLARE original text; modified text;
BEGIN
 original:=pg_get_functiondef('attendance_private.dispatch_without_time_bank(uuid,text,jsonb,uuid)'::regprocedure);
 modified:=replace(original,$old$IF _operation NOT IN ('update_employee','save_lot') THEN$old$,$new$IF _operation NOT IN ('update_employee','save_lot','save_anomaly_rules') THEN$new$);
 modified:=replace(modified,$old$IF _operation='save_lot' THEN$old$,$new$IF _operation='save_anomaly_rules' THEN
  IF _payload->>'gap_seconds' IS NULL OR coalesce((_payload->>'gap_seconds')::numeric,0) NOT BETWEEN 1 AND 10 THEN RAISE EXCEPTION 'Elige entre 1 y 10 segundos'; END IF;
  UPDATE attendance_companies SET anomaly_gap_seconds=(_payload->>'gap_seconds')::numeric WHERE id=_company;
  res:=jsonb_build_object('ok',true,'gap_seconds',(_payload->>'gap_seconds')::numeric);
 ELSIF _operation='save_lot' THEN$new$);
 IF modified=original THEN RAISE EXCEPTION 'No se encontró el bloqueo previo de anomalías'; END IF;
 EXECUTE modified;
END
$patch$;