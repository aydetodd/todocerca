ALTER TABLE public.attendance_employees ADD COLUMN hire_date date;
CREATE TABLE public.attendance_vacation_cycles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid NOT NULL REFERENCES public.attendance_companies(id), employee_id uuid NOT NULL REFERENCES public.attendance_employees(id) ON DELETE CASCADE, service_year integer NOT NULL, entitlement integer NOT NULL, used_before integer NOT NULL DEFAULT 0, confirmed_by uuid NOT NULL, is_test boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(employee_id,service_year));
GRANT SELECT ON public.attendance_vacation_cycles TO authenticated; GRANT ALL ON public.attendance_vacation_cycles TO service_role;
ALTER TABLE public.attendance_vacation_cycles ENABLE ROW LEVEL SECURITY;
CREATE POLICY vacation_cycle_managers ON public.attendance_vacation_cycles FOR SELECT TO authenticated USING (public.attendance_role(company_id) IN ('owner','executive_terminal'));
CREATE TABLE public.attendance_vacations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid NOT NULL REFERENCES public.attendance_companies(id), employee_id uuid NOT NULL REFERENCES public.attendance_employees(id) ON DELETE CASCADE, service_year integer NOT NULL, dates date[] NOT NULL, status text NOT NULL DEFAULT 'approved', note text NOT NULL DEFAULT '', actor_id uuid NOT NULL, is_test boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.attendance_vacations TO authenticated; GRANT ALL ON public.attendance_vacations TO service_role;
ALTER TABLE public.attendance_vacations ENABLE ROW LEVEL SECURITY;
CREATE POLICY vacation_managers ON public.attendance_vacations FOR SELECT TO authenticated USING (public.attendance_role(company_id) IN ('owner','executive_terminal'));
CREATE INDEX attendance_vacation_cycles_company ON public.attendance_vacation_cycles(company_id,employee_id);
CREATE INDEX attendance_vacations_company_employee ON public.attendance_vacations(company_id,employee_id,service_year);
CREATE OR REPLACE FUNCTION public.attendance_vacation_minimum(_years integer) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN _years IS NULL OR _years<1 THEN 0 WHEN _years<=5 THEN 10+2*_years ELSE 22+2*((_years-6)/5) END $$;
CREATE OR REPLACE FUNCTION attendance_private.vacation_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.attendance_employees WHERE id=NEW.employee_id AND company_id=NEW.company_id) THEN RAISE EXCEPTION 'Empleado de otra empresa'; END IF;
 IF NEW.service_year<1 OR NEW.service_year>100 THEN RAISE EXCEPTION 'Revisa el año de servicio'; END IF;
 IF TG_TABLE_NAME='attendance_vacation_cycles' THEN IF NEW.entitlement<public.attendance_vacation_minimum(NEW.service_year) OR NEW.entitlement>366 OR NEW.used_before<0 OR NEW.used_before>NEW.entitlement THEN RAISE EXCEPTION 'Revisa días otorgados y días ya disfrutados'; END IF;
 ELSE IF NEW.status NOT IN ('approved','cancelled') OR coalesce(cardinality(NEW.dates),0) NOT BETWEEN 1 AND 366 OR array_position(NEW.dates,NULL) IS NOT NULL OR length(NEW.note)>500 THEN RAISE EXCEPTION 'Revisa las fechas de vacaciones'; END IF; END IF;
 NEW.updated_at:=clock_timestamp(); RETURN NEW; END $$;
CREATE TRIGGER vacation_cycles_validate BEFORE INSERT OR UPDATE ON public.attendance_vacation_cycles FOR EACH ROW EXECUTE FUNCTION attendance_private.vacation_validate();
CREATE TRIGGER vacations_validate BEFORE INSERT OR UPDATE ON public.attendance_vacations FOR EACH ROW EXECUTE FUNCTION attendance_private.vacation_validate();
CREATE TRIGGER vacation_cycles_stamp BEFORE INSERT ON public.attendance_vacation_cycles FOR EACH ROW EXECUTE FUNCTION attendance_private.test_stamp();
CREATE TRIGGER vacations_stamp BEFORE INSERT ON public.attendance_vacations FOR EACH ROW EXECUTE FUNCTION attendance_private.test_stamp();
CREATE TRIGGER vacation_cycles_wake AFTER INSERT OR UPDATE ON public.attendance_vacation_cycles FOR EACH ROW EXECUTE FUNCTION attendance_private.wake_company();
CREATE TRIGGER vacations_wake AFTER INSERT OR UPDATE ON public.attendance_vacations FOR EACH ROW EXECUTE FUNCTION attendance_private.wake_company();
CREATE OR REPLACE FUNCTION attendance_private.vacation_employee_context(_employee jsonb,_from date DEFAULT NULL,_to date DEFAULT NULL) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _employee || jsonb_build_object('hire_date',(SELECT hire_date FROM public.attendance_employees WHERE id=(_employee->>'id')::uuid),'vacation_dates',coalesce((SELECT jsonb_agg(DISTINCT d ORDER BY d) FROM public.attendance_vacations v CROSS JOIN LATERAL unnest(v.dates) d WHERE v.employee_id=(_employee->>'id')::uuid AND v.status='approved' AND (_from IS NULL OR d>=_from) AND (_to IS NULL OR d<=_to)),'[]'::jsonb)) $$;
CREATE OR REPLACE FUNCTION public.attendance_snapshot(_company uuid,_day date DEFAULT (now() AT TIME ZONE 'America/Hermosillo')::date) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public AS $$ DECLARE res jsonb; BEGIN res:=attendance_private.snapshot_full(_company,_day); IF public.attendance_role(_company) IN ('owner','executive_terminal') THEN res:=res||jsonb_build_object('employees',coalesce((SELECT jsonb_agg(attendance_private.vacation_employee_context(e)) FROM jsonb_array_elements(coalesce(res->'employees','[]')) e),'[]')); END IF; RETURN res; END $$;
CREATE OR REPLACE FUNCTION public.attendance_report_page(_company uuid,_from date,_to date,_page integer DEFAULT 1) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public AS $$ DECLARE res jsonb; BEGIN res:=attendance_private.report_page(_company,_from,_to,_page); RETURN res||jsonb_build_object('employees',coalesce((SELECT jsonb_agg(attendance_private.vacation_employee_context(e,_from,_to)) FROM jsonb_array_elements(res->'employees') e),'[]')); END $$;
CREATE OR REPLACE FUNCTION public.attendance_vacations_page(_company uuid,_page integer DEFAULT 1) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE ids uuid[]; BEGIN
 IF public.attendance_role(_company) IS NULL OR public.attendance_role(_company) NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Solo Apoderado o RH' USING ERRCODE='42501'; END IF;
 IF _page IS NULL OR _page<1 OR _page>1000 THEN RAISE EXCEPTION 'Página inválida'; END IF;
 SELECT array_agg(id) INTO ids FROM (SELECT id FROM public.attendance_employees WHERE company_id=_company AND status='active' ORDER BY name,id LIMIT 100 OFFSET (_page-1)*100) e;
 RETURN jsonb_build_object('today',(now() AT TIME ZONE 'America/Hermosillo')::date,'employees',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'department',department,'hire_date',hire_date) ORDER BY name,id),'[]') FROM public.attendance_employees WHERE id=ANY(ids)), 'cycles',(SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]') FROM public.attendance_vacation_cycles c WHERE employee_id=ANY(ids)),'vacations',(SELECT coalesce(jsonb_agg(to_jsonb(v) ORDER BY created_at DESC),'[]') FROM public.attendance_vacations v WHERE employee_id=ANY(ids)),'has_more',(SELECT count(*) FROM public.attendance_employees WHERE company_id=_company AND status='active')>_page*100);
 END $$;
REVOKE ALL ON FUNCTION public.attendance_vacations_page(uuid,integer) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.attendance_vacations_page(uuid,integer) TO authenticated,service_role;
ALTER FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) RENAME TO dispatch_before_vacations;
CREATE OR REPLACE FUNCTION attendance_private.dispatch(_company uuid,_operation text,_payload jsonb,_key uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$ DECLARE c public.attendance_companies; e public.attendance_employees; prior public.attendance_receipts; res jsonb; h date; y integer; a date; dates_selected date[]; start_day date; end_day date; cycle public.attendance_vacation_cycles; used integer; granted integer; baseline integer; target uuid; prev_hash text; stamp timestamptz:=clock_timestamp(); BEGIN
 IF _operation NOT IN ('save_employee','update_employee','save_vacation_cycle','approve_vacation','cancel_vacation') THEN RETURN attendance_private.dispatch_before_vacations(_company,_operation,_payload,_key); END IF;
 IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM public.attendance_companies WHERE id=_company FOR UPDATE;
 IF c.id IS NULL OR c.reset_at IS NOT NULL OR public.attendance_role(_company) IS NULL OR public.attendance_role(_company) NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Solo Apoderado o RH de esta empresa' USING ERRCODE='42501'; END IF;
 IF _payload IS NULL OR _key IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
 IF EXISTS(SELECT 1 FROM attendance_private.test_retired_keys WHERE actor_id=auth.uid() AND operation_key=_key) THEN RAISE EXCEPTION 'Esta prueba fue borrada. Inicia otra operación.'; END IF;
 SELECT * INTO prior FROM public.attendance_receipts WHERE actor_id=auth.uid() AND operation_key=_key;
 IF FOUND THEN IF prior.company_id<>_company OR prior.operation<>_operation OR prior.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF; RETURN prior.result; END IF;
 IF _operation IN ('save_employee','update_employee') THEN
 h:=nullif(_payload->>'hire_date','')::date;
 IF h IS NOT NULL AND (h>(now() AT TIME ZONE 'America/Hermosillo')::date OR h<DATE '1900-01-01') THEN RAISE EXCEPTION 'La fecha de ingreso debe ser real y no futura'; END IF;
 IF _operation='update_employee' AND _payload ? 'hire_date' AND EXISTS(SELECT 1 FROM public.attendance_vacation_cycles WHERE employee_id=(_payload->>'id')::uuid AND company_id=_company) AND h IS DISTINCT FROM (SELECT hire_date FROM public.attendance_employees WHERE id=(_payload->>'id')::uuid AND company_id=_company) THEN RAISE EXCEPTION 'Ya hay vacaciones registradas; la fecha de ingreso no puede cambiarse sin revisar el historial'; END IF;
 res:=attendance_private.dispatch_before_vacations(_company,_operation,_payload,_key);
 IF _payload ? 'hire_date' THEN UPDATE public.attendance_employees SET hire_date=h,updated_at=stamp WHERE company_id=_company AND id=(res->>'id')::uuid; END IF;
 RETURN res;
 END IF;
 IF _operation='cancel_vacation' THEN
 UPDATE public.attendance_vacations SET status='cancelled',updated_at=stamp WHERE company_id=_company AND id=(_payload->>'id')::uuid AND status='approved' RETURNING id INTO target;
 IF target IS NULL THEN RAISE EXCEPTION 'Vacaciones no disponibles'; END IF;
 ELSE
 SELECT * INTO e FROM public.attendance_employees WHERE company_id=_company AND id=(_payload->>'employee_id')::uuid AND status='active';
 IF e.id IS NULL OR e.hire_date IS NULL THEN RAISE EXCEPTION 'Primero guarda la fecha real de ingreso del empleado'; END IF;
 y:=(_payload->>'service_year')::integer;
 IF y IS NULL OR y NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Revisa el año de servicio'; END IF;
 a:=(e.hire_date+make_interval(years=>y))::date;
 IF a>(now() AT TIME ZONE 'America/Hermosillo')::date THEN RAISE EXCEPTION 'Todavía no cumple ese año de servicio'; END IF;
 SELECT coalesce(sum(cardinality(dates)),0) INTO used FROM public.attendance_vacations WHERE employee_id=e.id AND service_year=y AND status='approved';
 IF _operation='save_vacation_cycle' THEN
 granted:=(_payload->>'entitlement')::integer; baseline:=(_payload->>'used_before')::integer;
 IF granted IS NULL OR baseline IS NULL OR coalesce((_payload->>'confirmed')::boolean,false) IS NOT TRUE OR granted<public.attendance_vacation_minimum(y) OR granted>366 OR baseline<0 OR baseline+used>granted THEN RAISE EXCEPTION 'Confirma los días otorgados y ya disfrutados; no excedas el saldo'; END IF;
 INSERT INTO public.attendance_vacation_cycles(company_id,employee_id,service_year,entitlement,used_before,confirmed_by) VALUES(_company,e.id,y,granted,baseline,auth.uid()) ON CONFLICT(employee_id,service_year) DO UPDATE SET entitlement=excluded.entitlement,used_before=excluded.used_before,confirmed_by=excluded.confirmed_by,updated_at=stamp RETURNING id INTO target;
 ELSE
 SELECT * INTO cycle FROM public.attendance_vacation_cycles WHERE employee_id=e.id AND service_year=y;
 IF cycle.id IS NULL THEN RAISE EXCEPTION 'Confirma primero el saldo de este año de servicio'; END IF;
 start_day:=(_payload->>'from')::date; end_day:=(_payload->>'to')::date;
 IF start_day IS NULL OR end_day IS NULL OR end_day<start_day OR end_day-start_day>366 OR start_day<a THEN RAISE EXCEPTION 'Elige fechas desde el aniversario, hasta 366 días por registro'; END IF;
 SELECT array_agg(d::date ORDER BY d) INTO dates_selected FROM generate_series(start_day::timestamp,end_day::timestamp,interval '1 day') d JOIN public.attendance_shifts s ON s.id=e.shift_id AND s.company_id=_company AND s.archived_at IS NULL WHERE extract(dow FROM d)::integer=ANY(s.working_days) AND extract(dow FROM d)::integer IS DISTINCT FROM s.rest_weekday AND NOT EXISTS(SELECT 1 FROM public.attendance_calendar_days cd WHERE cd.company_id=_company AND cd.day=d::date AND cd.day_type IN ('official_holiday','mandatory_rest','unpaid_rest','custom_holiday'));
 IF coalesce(cardinality(dates_selected),0)=0 THEN RAISE EXCEPTION 'No hay días laborables en ese periodo; revisa turno y calendario'; END IF;
 IF EXISTS(SELECT 1 FROM public.attendance_vacations WHERE employee_id=e.id AND status='approved' AND dates && dates_selected) THEN RAISE EXCEPTION 'Hay días que ya tienen vacaciones autorizadas'; END IF;
 IF cycle.used_before+used+cardinality(dates_selected)>cycle.entitlement THEN RAISE EXCEPTION 'No hay suficientes días disponibles'; END IF;
 INSERT INTO public.attendance_vacations(company_id,employee_id,service_year,dates,note,actor_id) VALUES(_company,e.id,y,dates_selected,coalesce(_payload->>'note',''),auth.uid()) RETURNING id INTO target;
 END IF;
 END IF;
 res:=jsonb_build_object('ok',true,'id',target);
 SELECT hash INTO prev_hash FROM public.attendance_audit WHERE company_id=_company ORDER BY created_at DESC,id DESC LIMIT 1;
 INSERT INTO public.attendance_audit(company_id,actor_id,operation,payload,previous_hash,hash,created_at) VALUES(_company,auth.uid(),_operation,_payload,prev_hash,encode(digest(coalesce(prev_hash,'')||_company::text||auth.uid()::text||_operation||_payload::text||stamp::text,'sha256'),'hex'),stamp);
 INSERT INTO public.attendance_receipts(company_id,actor_id,operation_key,operation,payload,result) VALUES(_company,auth.uid(),_key,_operation,_payload,res);
 RETURN res; END $$;
REVOKE ALL ON FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION attendance_private.dispatch(uuid,text,jsonb,uuid) TO authenticated,service_role;
REVOKE ALL ON FUNCTION attendance_private.vacation_employee_context(jsonb,date,date) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION attendance_private.vacation_employee_context(jsonb,date,date) TO authenticated,service_role;
DO $$ BEGIN IF public.attendance_vacation_minimum(1)<>12 OR public.attendance_vacation_minimum(5)<>20 OR public.attendance_vacation_minimum(6)<>22 OR public.attendance_vacation_minimum(10)<>22 OR public.attendance_vacation_minimum(11)<>24 OR public.attendance_vacation_minimum(30)<>30 OR public.attendance_vacation_minimum(31)<>32 THEN RAISE EXCEPTION 'Error en tabla de vacaciones'; END IF; END $$;