CREATE TABLE public.attendance_slot_purchases (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid NOT NULL REFERENCES public.attendance_companies(id), owner_id uuid NOT NULL, stripe_session_id text NOT NULL UNIQUE, quantity integer NOT NULL, amount_cents bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.attendance_slot_purchases TO service_role;
ALTER TABLE public.attendance_slot_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY service_purchases ON public.attendance_slot_purchases FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE FUNCTION attendance_private.slot_available_for_use(_slot uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM attendance_slots s WHERE s.id=_slot AND (s.paid_at IS NOT NULL OR EXISTS(SELECT 1 FROM attendance_employees e WHERE e.slot_id=s.id))) $$;
REVOKE ALL ON FUNCTION attendance_private.slot_available_for_use(uuid) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.attendance_employee_slot_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 PERFORM 1 FROM attendance_companies WHERE id=NEW.company_id FOR UPDATE;
 IF coalesce(length(trim(NEW.name)),0)=0 OR coalesce(length(trim(NEW.position)),0)=0 OR coalesce(length(trim(NEW.department)),0)=0 OR coalesce(NEW.rfc,'') !~ '^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$' THEN RAISE EXCEPTION 'Completa Nombre, RFC, Departamento y Puesto'; END IF;
 IF TG_OP='INSERT' AND NOT attendance_private.slot_available_for_use(NEW.slot_id) THEN RAISE EXCEPTION 'Este espacio no está pagado. Compra espacios con Stripe'; END IF;
 IF TG_OP='INSERT' AND EXISTS(SELECT 1 FROM attendance_employees WHERE slot_id=NEW.slot_id AND status IN ('active','pending_activation')) THEN RAISE EXCEPTION 'Espacio ocupado'; END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.attendance_employee_slot_guard() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER attendance_employee_paid_slot BEFORE INSERT ON public.attendance_employees FOR EACH ROW EXECUTE FUNCTION public.attendance_employee_slot_guard();
CREATE OR REPLACE FUNCTION attendance_private.slots_page(_company uuid,_page integer,_search text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF attendance_role(_company) IS NULL OR attendance_role(_company) NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 IF _page IS NULL OR _page<1 OR _page>1000 OR length(_search)>120 THEN RAISE EXCEPTION 'Página inválida'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT s.id,s.position,s.sub_index,CASE WHEN e.id IS NOT NULL THEN s.card_number END card_number,a.ordinal axis_ordinal,(s.paid_at IS NOT NULL) paid,e.id employee_id,e.name,e.status,e.enabled FROM attendance_slots s JOIN attendance_axes a ON a.id=s.axis_id LEFT JOIN attendance_employees e ON e.slot_id=s.id AND e.status IN ('active','pending_activation') WHERE s.company_id=_company AND attendance_private.slot_available_for_use(s.id) AND (coalesce(_search,'')='' OR e.name ILIKE '%'||_search||'%' OR s.sub_index::text=_search) ORDER BY s.position LIMIT 89 OFFSET (_page-1)*89) x); END $$;
DO $patch$ DECLARE def text; old text; BEGIN
 def:=pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure);
 old:='WHERE s.company_id=c.id AND NOT EXISTS';
 IF position(old IN def)=0 THEN RAISE EXCEPTION 'Missing employee selection'; END IF;
 def:=replace(def,old,'WHERE s.company_id=c.id AND attendance_private.slot_available_for_use(s.id) AND NOT EXISTS');
 EXECUTE def;
 def:=pg_get_functiondef('attendance_private.dispatch(uuid,text,jsonb,uuid)'::regprocedure);
 def:=replace(def,'IF _operation NOT IN (', 'IF _operation=''generate_axes'' THEN RAISE EXCEPTION ''Compra espacios con Stripe; no se generan gratis''; END IF; IF _operation NOT IN (');
 EXECUTE def;
 def:=pg_get_functiondef('attendance_private.snapshot_full(uuid,date)'::regprocedure);
 def:=replace(def,'res:=attendance_private.attendance_snapshot(_company,_day);','res:=attendance_private.attendance_snapshot(_company,_day); IF res->>''role'' IN (''owner'',''executive_terminal'') THEN res:=res||jsonb_build_object(''capacity'',(SELECT count(*) FROM attendance_slots s WHERE s.company_id=_company AND attendance_private.slot_available_for_use(s.id)),''available_slots'',(SELECT count(*) FROM attendance_slots s WHERE s.company_id=_company AND attendance_private.slot_available_for_use(s.id) AND NOT EXISTS(SELECT 1 FROM attendance_employees e WHERE e.slot_id=s.id AND e.status IN (''active'',''pending_activation'')))); END IF;');
 EXECUTE def;
 END $patch$;
CREATE FUNCTION public.attendance_credit_slots(_company uuid,_owner uuid,_session text,_quantity integer,_amount bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE c attendance_companies; prior attendance_slot_purchases; available integer; existing integer; needed integer; base text; axis uuid; i integer; j integer; credited integer; BEGIN
 IF _quantity IS NULL OR _quantity NOT BETWEEN 1 AND 89000 OR _amount IS DISTINCT FROM _quantity::bigint*7500 OR coalesce(_session,'') NOT LIKE 'cs_%' THEN RAISE EXCEPTION 'Compra inválida'; END IF;
 SELECT * INTO c FROM attendance_companies WHERE id=_company AND owner_id=_owner FOR UPDATE; IF c.id IS NULL THEN RAISE EXCEPTION 'Empresa no disponible'; END IF;
 SELECT * INTO prior FROM attendance_slot_purchases WHERE stripe_session_id=_session;
 IF FOUND THEN IF prior.company_id<>_company OR prior.owner_id<>_owner OR prior.quantity<>_quantity OR prior.amount_cents<>_amount THEN RAISE EXCEPTION 'Pago de otra compra'; END IF; RETURN jsonb_build_object('ok',true,'quantity',prior.quantity,'already_credited',true); END IF;
 SELECT count(*) INTO available FROM attendance_slots s WHERE s.company_id=_company AND NOT attendance_private.slot_available_for_use(s.id);
 SELECT count(*) INTO existing FROM attendance_axes WHERE company_id=_company;
 needed:=ceil(greatest(0,_quantity-available)::numeric/89)::integer;
 IF existing+needed>1000 THEN RAISE EXCEPTION 'Capacidad máxima: 89,000'; END IF;
 FOR i IN existing+1..existing+needed LOOP
 base:=left(attendance_private.next_qard_axis_number(_owner),14);
 INSERT INTO attendance_axes(company_id,ordinal,principal_number) VALUES(_company,i,base||'00') RETURNING id INTO axis;
 FOR j IN 11..99 LOOP INSERT INTO attendance_slots(company_id,axis_id,position,sub_index,card_number) VALUES(_company,axis,(i-1)*89+j-10,j,base||lpad(j::text,2,'0')); END LOOP;
 END LOOP;
 UPDATE attendance_slots SET paid_at=now() WHERE id IN (SELECT s.id FROM attendance_slots s WHERE s.company_id=_company AND NOT attendance_private.slot_available_for_use(s.id) ORDER BY s.position LIMIT _quantity);
 GET DIAGNOSTICS credited=ROW_COUNT; IF credited<>_quantity THEN RAISE EXCEPTION 'No se acreditó la cantidad completa'; END IF;
 INSERT INTO attendance_slot_purchases(company_id,owner_id,stripe_session_id,quantity,amount_cents) VALUES(_company,_owner,_session,_quantity,_amount);
 UPDATE attendance_companies SET updated_at=clock_timestamp() WHERE id=_company;
 RETURN jsonb_build_object('ok',true,'quantity',credited); END $$;
REVOKE ALL ON FUNCTION public.attendance_credit_slots(uuid,uuid,text,integer,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_credit_slots(uuid,uuid,text,integer,bigint) TO service_role;