CREATE TABLE public.attendance_companies(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL UNIQUE,name text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.attendance_companies TO authenticated; GRANT ALL ON public.attendance_companies TO service_role;
ALTER TABLE public.attendance_companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_read ON public.attendance_companies FOR SELECT TO authenticated USING(owner_id=auth.uid());
CREATE TABLE public.attendance_members(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),company_id uuid NOT NULL REFERENCES public.attendance_companies(id),user_id uuid NOT NULL,role text NOT NULL,invited_by uuid NOT NULL,status text NOT NULL DEFAULT 'pending',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(company_id,user_id));
GRANT SELECT ON public.attendance_members TO authenticated; GRANT ALL ON public.attendance_members TO service_role;
ALTER TABLE public.attendance_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_membership ON public.attendance_members FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.attendance_role(_company uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT CASE WHEN c.owner_id=auth.uid() THEN 'owner' ELSE (SELECT m.role FROM attendance_members m WHERE m.company_id=c.id AND m.user_id=auth.uid() AND m.status='active') END FROM attendance_companies c WHERE c.id=_company $$;
REVOKE ALL ON FUNCTION public.attendance_role(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.attendance_role(uuid) TO authenticated,service_role;
CREATE POLICY member_company ON public.attendance_companies FOR SELECT TO authenticated USING(public.attendance_role(id) IS NOT NULL);
CREATE POLICY manager_members ON public.attendance_members FOR SELECT TO authenticated USING(public.attendance_role(company_id) IN ('owner','executive_terminal'));
CREATE TABLE public.attendance_axes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),company_id uuid NOT NULL REFERENCES public.attendance_companies(id),ordinal integer NOT NULL,principal_number text NOT NULL UNIQUE,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(company_id,ordinal));
GRANT ALL ON public.attendance_axes TO service_role;
ALTER TABLE public.attendance_axes ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_axes ON public.attendance_axes FOR SELECT TO authenticated USING(public.attendance_role(company_id)='owner'); GRANT SELECT ON public.attendance_axes TO authenticated;
CREATE TABLE public.attendance_slots(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),company_id uuid NOT NULL REFERENCES public.attendance_companies(id),axis_id uuid NOT NULL REFERENCES public.attendance_axes(id),position integer NOT NULL,sub_index integer NOT NULL,card_number text NOT NULL UNIQUE,card_type text NOT NULL DEFAULT 'attendance_only',daily_spending_limit numeric NOT NULL DEFAULT 0,deposit_transfer_limit numeric NOT NULL DEFAULT 0,paid_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(company_id,position),UNIQUE(axis_id,sub_index));
GRANT ALL ON public.attendance_slots TO service_role;
ALTER TABLE public.attendance_slots ENABLE ROW LEVEL SECURITY;
-- Slots and axis numbers are available exclusively through sanitized RPC snapshots.
CREATE TABLE public.attendance_shifts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),company_id uuid NOT NULL REFERENCES public.attendance_companies(id),name text NOT NULL,start_time time NOT NULL,break_start time,break_end time,end_time time NOT NULL,automatic_break boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.attendance_shifts TO authenticated; GRANT ALL ON public.attendance_shifts TO service_role;
ALTER TABLE public.attendance_shifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY manager_shifts ON public.attendance_shifts FOR SELECT TO authenticated USING(public.attendance_role(company_id) IN ('owner','executive_terminal'));
CREATE TABLE public.attendance_employees(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),company_id uuid NOT NULL REFERENCES public.attendance_companies(id),slot_id uuid REFERENCES public.attendance_slots(id),personal_card_id uuid REFERENCES public.qard_sub_qr(id),name text NOT NULL,position text NOT NULL,department text NOT NULL DEFAULT '',shift_id uuid REFERENCES public.attendance_shifts(id),status text NOT NULL DEFAULT 'active',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.attendance_employees TO authenticated; GRANT ALL ON public.attendance_employees TO service_role;
ALTER TABLE public.attendance_employees ENABLE ROW LEVEL SECURITY;
CREATE POLICY manager_employees ON public.attendance_employees FOR SELECT TO authenticated USING(public.attendance_role(company_id) IN ('owner','executive_terminal'));
CREATE UNIQUE INDEX attendance_active_slot ON public.attendance_employees(slot_id) WHERE status IN ('active','pending_activation');
CREATE UNIQUE INDEX attendance_active_personal ON public.attendance_employees(company_id,personal_card_id) WHERE status='active';
CREATE TABLE public.attendance_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),company_id uuid NOT NULL REFERENCES public.attendance_companies(id),employee_id uuid NOT NULL REFERENCES public.attendance_employees(id),actor_id uuid NOT NULL,action text NOT NULL,occurred_at timestamptz NOT NULL DEFAULT now(),latitude double precision,longitude double precision,gps_accuracy double precision,lot text,operation_key uuid NOT NULL UNIQUE,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.attendance_events TO authenticated; GRANT ALL ON public.attendance_events TO service_role;
ALTER TABLE public.attendance_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY manager_events ON public.attendance_events FOR SELECT TO authenticated USING(public.attendance_role(company_id) IN ('owner','executive_terminal'));
CREATE INDEX attendance_events_employee_time ON public.attendance_events(employee_id,occurred_at DESC);
CREATE INDEX attendance_events_company_time ON public.attendance_events(company_id,occurred_at DESC);
CREATE TABLE public.attendance_audit(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),company_id uuid NOT NULL REFERENCES public.attendance_companies(id),actor_id uuid NOT NULL,operation text NOT NULL,payload jsonb NOT NULL,previous_hash text,hash text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.attendance_audit TO authenticated; GRANT ALL ON public.attendance_audit TO service_role;
ALTER TABLE public.attendance_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_audit ON public.attendance_audit FOR SELECT TO authenticated USING(public.attendance_role(company_id)='owner');
CREATE TABLE public.attendance_receipts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),company_id uuid NOT NULL REFERENCES public.attendance_companies(id),actor_id uuid NOT NULL,operation_key uuid NOT NULL,operation text NOT NULL,payload jsonb NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(actor_id,operation_key));
GRANT ALL ON public.attendance_receipts TO service_role; ALTER TABLE public.attendance_receipts ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.attendance_validate() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 NEW.updated_at=now();
 IF TG_TABLE_NAME='attendance_members' THEN IF NEW.role NOT IN ('executive_terminal','guard_terminal') OR NEW.status NOT IN ('pending','active','revoked') THEN RAISE EXCEPTION 'Invalid membership'; END IF;
 ELSIF TG_TABLE_NAME='attendance_slots' THEN IF NEW.sub_index NOT BETWEEN 11 AND 99 OR NEW.card_type<>'attendance_only' OR NEW.daily_spending_limit<>0 OR NEW.deposit_transfer_limit<>0 THEN RAISE EXCEPTION 'Attendance cards cannot hold payment limits'; END IF;
 ELSIF TG_TABLE_NAME='attendance_axes' THEN IF NEW.ordinal NOT BETWEEN 1 AND 1000 OR NEW.principal_number !~ '^[0-9]{14}00$' THEN RAISE EXCEPTION 'Invalid axis'; END IF;
 ELSIF TG_TABLE_NAME='attendance_employees' THEN IF (NEW.slot_id IS NULL)=(NEW.personal_card_id IS NULL) OR NEW.status NOT IN ('active','pending_activation','inactive') THEN RAISE EXCEPTION 'Invalid employee'; END IF;
 END IF; RETURN NEW; END $$;
CREATE OR REPLACE FUNCTION public.attendance_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN RAISE EXCEPTION 'Attendance history is immutable'; END $$;
CREATE TRIGGER attendance_event_immutable BEFORE UPDATE OR DELETE ON public.attendance_events FOR EACH ROW EXECUTE FUNCTION public.attendance_immutable();
CREATE TRIGGER attendance_audit_immutable BEFORE UPDATE OR DELETE ON public.attendance_audit FOR EACH ROW EXECUTE FUNCTION public.attendance_immutable();
CREATE TRIGGER attendance_receipt_immutable BEFORE UPDATE OR DELETE ON public.attendance_receipts FOR EACH ROW EXECUTE FUNCTION public.attendance_immutable();
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['attendance_companies','attendance_members','attendance_axes','attendance_slots','attendance_shifts','attendance_employees'] LOOP EXECUTE format('CREATE TRIGGER attendance_validate BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.attendance_validate()',t); END LOOP; END $$;
CREATE OR REPLACE FUNCTION public.attendance_command(_company uuid,_operation text,_payload jsonb DEFAULT '{}'::jsonb,_key uuid DEFAULT gen_random_uuid()) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE me uuid:=auth.uid(); role_name text; c public.attendance_companies; prior public.attendance_receipts; res jsonb; target uuid; n integer; existing integer; i integer; j integer; seq integer; base text; main text; slot public.attendance_slots; emp public.attendance_employees; last_event public.attendance_events; chosen text; membership public.attendance_members; prev_hash text; stamp timestamptz:=clock_timestamp();
BEGIN
 IF me IS NULL THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 IF _key IS NULL OR _payload IS NULL THEN RAISE EXCEPTION 'Faltan datos'; END IF;
 IF _operation='create_company' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended(me::text,0));
  IF NOT EXISTS(SELECT 1 FROM qard_sub_qr WHERE titular_user_id=me AND sub_index=0) THEN RAISE EXCEPTION 'Necesitas una QaRd Principal 00'; END IF;
  IF length(trim(_payload->>'name')) NOT BETWEEN 1 AND 120 OR _payload->>'name' IS NULL THEN RAISE EXCEPTION 'Escribe el nombre de tu empresa'; END IF;
  INSERT INTO attendance_companies(owner_id,name) VALUES(me,trim(_payload->>'name')) ON CONFLICT(owner_id) DO NOTHING;
  SELECT * INTO c FROM attendance_companies WHERE owner_id=me; RETURN jsonb_build_object('id',c.id);
 END IF;
 SELECT * INTO c FROM attendance_companies WHERE id=_company FOR UPDATE;
 IF c.id IS NULL THEN RAISE EXCEPTION 'Empresa no disponible' USING ERRCODE='42501'; END IF;
 role_name:=attendance_role(c.id);
 IF _operation='accept_invite' THEN
  UPDATE attendance_members SET status='active' WHERE company_id=c.id AND user_id=me AND status='pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitación no disponible' USING ERRCODE='42501'; END IF;
  role_name:=attendance_role(c.id);
 END IF;
 IF role_name IS NULL THEN RAISE EXCEPTION 'Tu acceso fue revocado o no tienes permiso' USING ERRCODE='42501'; END IF;
 SELECT * INTO prior FROM attendance_receipts WHERE actor_id=me AND operation_key=_key;
 IF FOUND THEN IF prior.company_id<>c.id OR prior.operation<>_operation OR prior.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF; RETURN prior.result; END IF;
 IF _operation='generate_axes' THEN
  IF role_name<>'owner' THEN RAISE EXCEPTION 'Solo el dueño genera cuentas' USING ERRCODE='42501'; END IF;
  n:=(_payload->>'employees')::integer; IF n IS NULL OR n<1 OR n>89000 THEN RAISE EXCEPTION 'Capacidad máxima: 89,000 empleados; contacta a TodoCerca para Enterprise'; END IF;
  n:=ceil(n::numeric/89)::integer; SELECT count(*) INTO existing FROM attendance_axes WHERE company_id=c.id;
  SELECT qard_number INTO main FROM qard_sub_qr WHERE titular_user_id=me AND sub_index=0;
  FOR i IN existing+1..n LOOP
   INSERT INTO qard_secuencia_municipio(pp,ee,mmm,next_id) VALUES(left(main,2),substring(main,3,2),substring(main,5,3),2) ON CONFLICT(pp,ee,mmm) DO UPDATE SET next_id=qard_secuencia_municipio.next_id+1 RETURNING next_id-1 INTO seq;
   IF seq>9999999 THEN RAISE EXCEPTION 'Numeración agotada'; END IF;
   base:=left(main,7)||lpad(seq::text,7,'0');
   INSERT INTO attendance_axes(company_id,ordinal,principal_number) VALUES(c.id,i,base||'00') RETURNING id INTO target;
   FOR j IN 11..99 LOOP INSERT INTO attendance_slots(company_id,axis_id,position,sub_index,card_number) VALUES(c.id,target,(i-1)*89+j-10,j,base||lpad(j::text,2,'0')); END LOOP;
  END LOOP; res:=jsonb_build_object('capacity',greatest(n,existing)*89,'cost',0);
 ELSIF _operation='invite' THEN
  chosen:=_payload->>'role'; IF chosen IS NULL OR chosen NOT IN ('guard_terminal','executive_terminal') OR role_name='guard_terminal' OR (chosen='executive_terminal' AND role_name<>'owner') THEN RAISE EXCEPTION 'No puedes invitar ese rol' USING ERRCODE='42501'; END IF;
  IF normalize_phone(_payload->>'phone')='' THEN RAISE EXCEPTION 'Escribe el teléfono registrado'; END IF;
  SELECT p.user_id INTO target FROM profiles p WHERE normalize_phone(p.telefono)=normalize_phone(_payload->>'phone') OR normalize_phone(p.phone)=normalize_phone(_payload->>'phone') LIMIT 1;
  IF target IS NULL OR target=c.owner_id OR target=me THEN RAISE EXCEPTION 'Elige otra cuenta registrada en TodoCerca'; END IF;
  SELECT * INTO membership FROM attendance_members WHERE company_id=c.id AND user_id=target;
  IF membership.role='executive_terminal' AND role_name<>'owner' THEN RAISE EXCEPTION 'Solo el dueño modifica RH' USING ERRCODE='42501'; END IF;
  INSERT INTO attendance_members(company_id,user_id,role,invited_by,status) VALUES(c.id,target,chosen,me,'pending') ON CONFLICT(company_id,user_id) DO UPDATE SET role=excluded.role,invited_by=excluded.invited_by,status='pending';
  INSERT INTO messages(sender_id,receiver_id,message,is_read) VALUES(me,target,'Te invitaron a Asistencia de '||c.name||'. Abre https://todocerca.mx/asistencia',false);
  res:=jsonb_build_object('ok',true);
 ELSIF _operation='revoke' THEN
  IF role_name NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
  SELECT * INTO membership FROM attendance_members WHERE id=(_payload->>'id')::uuid AND company_id=c.id FOR UPDATE;
  IF membership.id IS NULL OR (membership.role='executive_terminal' AND role_name<>'owner') THEN RAISE EXCEPTION 'Solo el dueño revoca RH' USING ERRCODE='42501'; END IF;
  IF coalesce(length(trim(_payload->>'reason')),0)=0 THEN RAISE EXCEPTION 'Escribe el motivo'; END IF;
  UPDATE attendance_members SET status='revoked' WHERE id=membership.id; res:=jsonb_build_object('ok',true);
 ELSIF _operation IN ('save_employee','deactivate_employee','save_shift','activate_employee') THEN
  IF role_name NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Solo dueño o RH' USING ERRCODE='42501'; END IF;
  IF _operation='activate_employee' THEN RAISE EXCEPTION 'Activación $50 pendiente: conecta Detecno antes de cobrar. No se descontó dinero.';
  ELSIF _operation='deactivate_employee' THEN
   SELECT * INTO emp FROM attendance_employees WHERE id=(_payload->>'id')::uuid AND company_id=c.id FOR UPDATE;
   IF emp.id IS NULL THEN RAISE EXCEPTION 'Empleado no disponible'; END IF;
   UPDATE attendance_employees SET status='inactive' WHERE id=emp.id; res:=jsonb_build_object('ok',true);
  ELSIF _operation='save_shift' THEN
   IF coalesce(length(trim(_payload->>'name')),0) NOT BETWEEN 1 AND 80 OR _payload->>'start_time' IS NULL OR _payload->>'end_time' IS NULL THEN RAISE EXCEPTION 'Completa el turno'; END IF;
   IF coalesce((_payload->>'automatic_break')::boolean,false) AND (_payload->>'break_start' IS NULL OR _payload->>'break_end' IS NULL OR _payload->>'break_start'=_payload->>'break_end') THEN RAISE EXCEPTION 'Completa el descanso automático'; END IF;
   INSERT INTO attendance_shifts(company_id,name,start_time,end_time,break_start,break_end,automatic_break) VALUES(c.id,trim(_payload->>'name'),(_payload->>'start_time')::time,(_payload->>'end_time')::time,nullif(_payload->>'break_start','')::time,nullif(_payload->>'break_end','')::time,coalesce((_payload->>'automatic_break')::boolean,false)) RETURNING id INTO target;
   res:=jsonb_build_object('id',target);
  ELSE
   IF coalesce(length(trim(_payload->>'name')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(_payload->>'position')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(_payload->>'department'),0)>100 THEN RAISE EXCEPTION 'Completa nombre y puesto'; END IF;
   IF nullif(_payload->>'shift_id','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=(_payload->>'shift_id')::uuid AND company_id=c.id) THEN RAISE EXCEPTION 'Turno de otra empresa'; END IF;
   IF nullif(_payload->>'personal_number','') IS NOT NULL THEN
    main:=regexp_replace(_payload->>'personal_number','\D','','g'); IF main !~ '^[0-9]{14}00$' THEN RAISE EXCEPTION 'Ingresa una QaRd Personal 00 de 16 dígitos'; END IF;
    SELECT id INTO target FROM qard_sub_qr WHERE qard_number=main AND sub_index=0 AND estado='activa'; IF target IS NULL THEN RAISE EXCEPTION 'QaRd Principal no disponible'; END IF;
    INSERT INTO attendance_employees(company_id,personal_card_id,name,position,department,shift_id) VALUES(c.id,target,trim(_payload->>'name'),trim(_payload->>'position'),coalesce(_payload->>'department',''),nullif(_payload->>'shift_id','')::uuid) RETURNING id INTO target;
    res:=jsonb_build_object('id',target,'status','active','cost',0);
   ELSE
    SELECT * INTO slot FROM attendance_slots WHERE id=(_payload->>'slot_id')::uuid AND company_id=c.id FOR UPDATE;
    IF slot.id IS NULL THEN RAISE EXCEPTION 'Espacio no disponible'; END IF;
    INSERT INTO attendance_employees(company_id,slot_id,name,position,department,shift_id,status) VALUES(c.id,slot.id,trim(_payload->>'name'),trim(_payload->>'position'),coalesce(_payload->>'department',''),nullif(_payload->>'shift_id','')::uuid,CASE WHEN slot.paid_at IS NOT NULL THEN 'active' ELSE 'pending_activation' END) RETURNING id INTO target;
    res:=jsonb_build_object('id',target,'status',CASE WHEN slot.paid_at IS NOT NULL THEN 'active' ELSE 'pending_activation' END,'cost',CASE WHEN slot.paid_at IS NOT NULL THEN 0 ELSE 50 END);
   END IF;
  END IF;
 ELSIF _operation='scan' THEN
  main:=trim(_payload->>'qr');
  SELECT e.* INTO emp FROM attendance_employees e LEFT JOIN attendance_slots s ON s.id=e.slot_id LEFT JOIN qard_sub_qr q ON q.id=e.personal_card_id WHERE e.company_id=c.id AND e.status='active' AND (s.card_number=main OR (q.qard_number=main AND q.estado='activa' AND q.sub_index=0)) LIMIT 1 FOR UPDATE OF e;
  IF emp.id IS NULL THEN RAISE EXCEPTION 'Tarjeta no activa o no pertenece a esta empresa'; END IF;
  chosen:=_payload->>'action'; IF chosen IS NULL OR chosen NOT IN ('entry','break','return','exit','extra_exit','remote') THEN RAISE EXCEPTION 'Elige una acción'; END IF;
  SELECT * INTO last_event FROM attendance_events WHERE employee_id=emp.id ORDER BY occurred_at DESC LIMIT 1;
  IF last_event.occurred_at>stamp-interval '3 seconds' THEN RAISE EXCEPTION 'Espera un momento antes de escanear otra vez'; END IF;
  IF chosen='remote' THEN
   IF _payload->>'latitude' IS NULL OR _payload->>'longitude' IS NULL OR (_payload->>'latitude')::float8 NOT BETWEEN -90 AND 90 OR (_payload->>'longitude')::float8 NOT BETWEEN -180 AND 180 OR coalesce((_payload->>'gps_age_ms')::integer,999999)>30000 OR (_payload->>'gps_age_ms')::integer<0 THEN RAISE EXCEPTION 'Remoto requiere ubicación GPS reciente'; END IF;
   chosen:=CASE WHEN last_event.action='remote_start' THEN 'remote_end' ELSE 'remote_start' END;
  END IF;
  INSERT INTO attendance_events(company_id,employee_id,actor_id,action,occurred_at,latitude,longitude,gps_accuracy,lot,operation_key) VALUES(c.id,emp.id,me,chosen,stamp,CASE WHEN chosen LIKE 'remote_%' THEN (_payload->>'latitude')::float8 END,CASE WHEN chosen LIKE 'remote_%' THEN (_payload->>'longitude')::float8 END,CASE WHEN chosen LIKE 'remote_%' THEN (_payload->>'gps_accuracy')::float8 END,left(_payload->>'lot',100),_key);
  res:=jsonb_build_object('ok',true,'name',emp.name,'action',chosen,'occurred_at',stamp,'suggestion',CASE WHEN chosen IN ('entry','return') THEN 'break' WHEN chosen='break' THEN 'return' WHEN chosen='remote_start' THEN 'remote' ELSE 'entry' END);
 ELSIF _operation='accept_invite' THEN res:=jsonb_build_object('ok',true);
 ELSE RAISE EXCEPTION 'Acción desconocida'; END IF;
 SELECT hash INTO prev_hash FROM attendance_audit WHERE company_id=c.id ORDER BY created_at DESC,id DESC LIMIT 1;
 INSERT INTO attendance_audit(company_id,actor_id,operation,payload,previous_hash,hash,created_at) VALUES(c.id,me,_operation,_payload,prev_hash,encode(digest(coalesce(prev_hash,'')||c.id::text||me::text||_operation||_payload::text||stamp::text,'sha256'),'hex'),stamp);
 INSERT INTO attendance_receipts(company_id,actor_id,operation_key,operation,payload,result) VALUES(c.id,me,_key,_operation,_payload,res); RETURN res;
END $$;
REVOKE ALL ON FUNCTION public.attendance_command(uuid,text,jsonb,uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.attendance_command(uuid,text,jsonb,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.attendance_snapshot(_company uuid,_day date DEFAULT (now() AT TIME ZONE 'America/Hermosillo')::date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE r text:=attendance_role(_company); out_data jsonb; BEGIN
 IF r IS NULL THEN RAISE EXCEPTION 'Acceso revocado' USING ERRCODE='42501'; END IF;
 out_data:=jsonb_build_object('role',r,'name',(SELECT name FROM attendance_companies WHERE id=_company));
 IF r='guard_terminal' THEN RETURN out_data; END IF;
 RETURN out_data||jsonb_build_object(
 'capacity',(SELECT count(*) FROM attendance_slots WHERE company_id=_company),
 'slots',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.id,'position',s.position,'paid',s.paid_at IS NOT NULL,'employee_id',e.id,'name',e.name,'status',e.status) ORDER BY s.position),'[]'::jsonb) FROM attendance_slots s LEFT JOIN attendance_employees e ON e.slot_id=s.id AND e.status IN ('active','pending_activation') WHERE s.company_id=_company),
 'employees',(SELECT coalesce(jsonb_agg(to_jsonb(e)-'personal_card_id'-'slot_id'),'[]'::jsonb) FROM attendance_employees e WHERE e.company_id=_company AND e.status IN ('active','pending_activation')),
 'shifts',(SELECT coalesce(jsonb_agg(to_jsonb(s)),'[]'::jsonb) FROM attendance_shifts s WHERE s.company_id=_company),
 'events',(SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.occurred_at),'[]'::jsonb) FROM attendance_events e WHERE e.company_id=_company AND e.occurred_at>=(_day::timestamp AT TIME ZONE 'America/Hermosillo') AND e.occurred_at<((_day+1)::timestamp AT TIME ZONE 'America/Hermosillo')),
 'members',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',m.id,'role',m.role,'status',m.status,'name',coalesce(p.nombre,p.apodo))),'[]'::jsonb) FROM attendance_members m LEFT JOIN profiles p ON p.user_id=m.user_id WHERE m.company_id=_company),
 'axes',CASE WHEN r='owner' THEN (SELECT coalesce(jsonb_agg(jsonb_build_object('ordinal',ordinal,'number',principal_number) ORDER BY ordinal),'[]'::jsonb) FROM attendance_axes WHERE company_id=_company) ELSE '[]'::jsonb END);
END $$;
REVOKE ALL ON FUNCTION public.attendance_snapshot(uuid,date) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.attendance_snapshot(uuid,date) TO authenticated;
CREATE OR REPLACE FUNCTION public.attendance_card(_employee uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE e public.attendance_employees; n text; BEGIN SELECT * INTO e FROM attendance_employees WHERE id=_employee; IF attendance_role(e.company_id) NOT IN ('owner','executive_terminal') OR attendance_role(e.company_id) IS NULL THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF; IF e.status<>'active' THEN RAISE EXCEPTION 'Tarjeta pendiente de activación'; END IF; SELECT card_number INTO n FROM attendance_slots WHERE id=e.slot_id; IF n IS NULL THEN SELECT qard_number INTO n FROM qard_sub_qr WHERE id=e.personal_card_id AND sub_index=0; END IF; RETURN jsonb_build_object('name',e.name,'position',e.position,'number',n); END $$;
REVOKE ALL ON FUNCTION public.attendance_card(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.attendance_card(uuid) TO authenticated;
ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_companies,public.attendance_members,public.attendance_employees,public.attendance_shifts,public.attendance_events;
COMMENT ON TABLE public.attendance_slots IS 'Operational attendance-only cards. No wallet, no financial CVV, no payments; suffix 11..99. First issuance blocked until real Detecno invoicing is enabled.';