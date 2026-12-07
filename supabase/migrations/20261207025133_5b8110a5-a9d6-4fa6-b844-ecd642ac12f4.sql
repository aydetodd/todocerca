ALTER TABLE public.attendance_employees ADD COLUMN rfc text;
CREATE UNIQUE INDEX attendance_active_rfc ON public.attendance_employees (company_id, upper(rfc)) WHERE rfc IS NOT NULL AND status IN ('active','pending_activation');

CREATE OR REPLACE FUNCTION attendance_private.attendance_command(_company uuid, _operation text, _payload jsonb DEFAULT '{}'::jsonb, _key uuid DEFAULT gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE me uuid:=auth.uid(); role_name text; c public.attendance_companies; prior public.attendance_receipts; res jsonb; target uuid; n integer; existing integer; i integer; j integer; seq integer; base text; main text; slot public.attendance_slots; emp public.attendance_employees; last_event public.attendance_events; chosen text; membership public.attendance_members; prev_hash text; stamp timestamptz:=clock_timestamp(); item jsonb; imported integer:=0; pending integer:=0; linked integer:=0;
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
  chosen:=_payload->>'role'; IF chosen IS NULL OR chosen NOT IN ('guard_terminal','executive_terminal','supervisor') OR role_name='guard_terminal' OR (chosen='executive_terminal' AND role_name<>'owner') OR (chosen='supervisor' AND role_name NOT IN ('owner','executive_terminal')) THEN RAISE EXCEPTION 'No puedes invitar ese rol' USING ERRCODE='42501'; END IF;
  IF normalize_phone(_payload->>'phone')='' THEN RAISE EXCEPTION 'Escribe el teléfono registrado'; END IF;
  SELECT p.user_id INTO target FROM profiles p WHERE normalize_phone(p.telefono)=normalize_phone(_payload->>'phone') OR normalize_phone(p.phone)=normalize_phone(_payload->>'phone') LIMIT 1;
  IF target IS NULL OR target=c.owner_id OR target=me THEN RAISE EXCEPTION 'Elige otra cuenta registrada en TodoCerca'; END IF;
  SELECT * INTO membership FROM attendance_members WHERE company_id=c.id AND user_id=target;
  IF membership.id IS NOT NULL AND (membership.user_id=me OR (membership.role='executive_terminal' AND role_name<>'owner') OR (role_name='supervisor' AND (membership.role<>'guard_terminal' OR membership.invited_by<>me))) THEN RAISE EXCEPTION 'Solo el dueño modifica RH' USING ERRCODE='42501'; END IF;
  INSERT INTO attendance_members(company_id,user_id,role,invited_by,status) VALUES(c.id,target,chosen,me,'pending') ON CONFLICT(company_id,user_id) DO UPDATE SET role=excluded.role,invited_by=excluded.invited_by,status='pending',enabled=true;
  INSERT INTO messages(sender_id,receiver_id,message,is_read) VALUES(me,target,'Te invitaron al Reloj checador digital de '||c.name||'. Abre https://todocerca.mx/asistencia',false);
  res:=jsonb_build_object('ok',true);
 ELSIF _operation='revoke' THEN
  IF role_name NOT IN ('owner','executive_terminal','supervisor') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
  SELECT * INTO membership FROM attendance_members WHERE id=(_payload->>'id')::uuid AND company_id=c.id FOR UPDATE;
  IF membership.id IS NULL OR membership.user_id=me OR (membership.role='executive_terminal' AND role_name<>'owner') OR (role_name='supervisor' AND (membership.role<>'guard_terminal' OR membership.invited_by<>me)) THEN RAISE EXCEPTION 'Solo el dueño revoca RH' USING ERRCODE='42501'; END IF;
  IF coalesce(length(trim(_payload->>'reason')),0)=0 THEN RAISE EXCEPTION 'Escribe el motivo'; END IF;
  WITH RECURSIVE descendants AS (SELECT user_id FROM attendance_members WHERE id=membership.id UNION SELECT m.user_id FROM attendance_members m JOIN descendants d ON m.invited_by=d.user_id WHERE m.company_id=c.id) UPDATE attendance_members SET status='revoked',enabled=false WHERE company_id=c.id AND user_id IN (SELECT user_id FROM descendants); res:=jsonb_build_object('ok',true);
 ELSIF _operation IN ('save_employee','deactivate_employee','save_shift','activate_employee','import_employees') THEN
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
  ELSIF _operation='import_employees' THEN
   IF jsonb_typeof(_payload->'employees')<>'array' OR jsonb_array_length(_payload->'employees') NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'El archivo debe contener entre 1 y 1,000 empleados'; END IF;
   n:=0;
   FOR item IN SELECT value FROM jsonb_array_elements(_payload->'employees') AS values(value) LOOP
    n:=n+1;
    BEGIN
     IF coalesce(length(trim(item->>'name')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(item->>'position')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(item->>'department'),0)>100 THEN RAISE EXCEPTION 'Completa nombre, puesto y departamento'; END IF;
     base:=upper(trim(item->>'rfc'));
     IF base IS NULL OR base !~ '^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$' THEN RAISE EXCEPTION 'RFC inválido'; END IF;
     IF EXISTS(SELECT 1 FROM attendance_employees WHERE company_id=c.id AND upper(rfc)=base AND status IN ('active','pending_activation')) THEN RAISE EXCEPTION 'El RFC ya está registrado'; END IF;
     IF nullif(item->>'shift_id','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=(item->>'shift_id')::uuid AND company_id=c.id) THEN RAISE EXCEPTION 'Turno de otra empresa'; END IF;
     IF nullif(item->>'personal_number','') IS NOT NULL THEN
      main:=regexp_replace(item->>'personal_number','\D','','g'); IF main !~ '^[0-9]{14}00$' THEN RAISE EXCEPTION 'Ingresa una QaRd Personal 00 de 16 dígitos'; END IF;
      SELECT id INTO target FROM qard_sub_qr WHERE qard_number=main AND sub_index=0 AND estado='activa'; IF target IS NULL THEN RAISE EXCEPTION 'QaRd Principal no disponible'; END IF;
      IF EXISTS(SELECT 1 FROM attendance_employees WHERE company_id=c.id AND personal_card_id=target AND status='active') THEN RAISE EXCEPTION 'La QaRd Personal ya está vinculada'; END IF;
      INSERT INTO attendance_employees(company_id,personal_card_id,name,rfc,position,department,shift_id) VALUES(c.id,target,trim(item->>'name'),base,trim(item->>'position'),coalesce(item->>'department',''),nullif(item->>'shift_id','')::uuid);
      linked:=linked+1;
     ELSE
      SELECT * INTO slot FROM attendance_slots s WHERE s.company_id=c.id AND NOT EXISTS(SELECT 1 FROM attendance_employees e WHERE e.slot_id=s.id AND e.status IN ('active','pending_activation')) ORDER BY s.position LIMIT 1 FOR UPDATE;
      IF slot.id IS NULL THEN RAISE EXCEPTION 'No quedan espacios; genera otra Cuenta Eje'; END IF;
      INSERT INTO attendance_employees(company_id,slot_id,name,rfc,position,department,shift_id,status) VALUES(c.id,slot.id,trim(item->>'name'),base,trim(item->>'position'),coalesce(item->>'department',''),nullif(item->>'shift_id','')::uuid,CASE WHEN slot.paid_at IS NOT NULL THEN 'active' ELSE 'pending_activation' END);
      IF slot.paid_at IS NULL THEN pending:=pending+1; END IF;
     END IF;
     imported:=imported+1;
    EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'Fila %: %',n+1,SQLERRM;
    END;
   END LOOP;
   res:=jsonb_build_object('ok',true,'imported',imported,'pending_activation',pending,'linked',linked,'cost',0);
  ELSE
   IF coalesce(length(trim(_payload->>'name')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(_payload->>'position')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(_payload->>'department'),0)>100 THEN RAISE EXCEPTION 'Completa nombre y puesto'; END IF;
   base:=upper(trim(_payload->>'rfc'));
   IF base IS NULL OR base !~ '^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$' THEN RAISE EXCEPTION 'Ingresa un RFC válido de 12 o 13 caracteres'; END IF;
   IF EXISTS(SELECT 1 FROM attendance_employees WHERE company_id=c.id AND upper(rfc)=base AND status IN ('active','pending_activation')) THEN RAISE EXCEPTION 'El RFC ya está registrado'; END IF;
   IF nullif(_payload->>'shift_id','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=(_payload->>'shift_id')::uuid AND company_id=c.id) THEN RAISE EXCEPTION 'Turno de otra empresa'; END IF;
   IF nullif(_payload->>'personal_number','') IS NOT NULL THEN
    main:=regexp_replace(_payload->>'personal_number','\D','','g'); IF main !~ '^[0-9]{14}00$' THEN RAISE EXCEPTION 'Ingresa una QaRd Personal 00 de 16 dígitos'; END IF;
    SELECT id INTO target FROM qard_sub_qr WHERE qard_number=main AND sub_index=0 AND estado='activa'; IF target IS NULL THEN RAISE EXCEPTION 'QaRd Principal no disponible'; END IF;
    IF EXISTS(SELECT 1 FROM attendance_employees WHERE company_id=c.id AND personal_card_id=target AND status='active') THEN RAISE EXCEPTION 'La QaRd Personal ya está vinculada'; END IF;
    INSERT INTO attendance_employees(company_id,personal_card_id,name,rfc,position,department,shift_id) VALUES(c.id,target,trim(_payload->>'name'),base,trim(_payload->>'position'),trim(_payload->>'position'),coalesce(_payload->>'department',''),nullif(_payload->>'shift_id','')::uuid) RETURNING id INTO target;
    res:=jsonb_build_object('id',target,'status','active','cost',0);
   ELSE
    SELECT * INTO slot FROM attendance_slots WHERE id=(_payload->>'slot_id')::uuid AND company_id=c.id FOR UPDATE;
    IF slot.id IS NULL THEN RAISE EXCEPTION 'Espacio no disponible'; END IF;
    INSERT INTO attendance_employees(company_id,slot_id,name,rfc,position,department,shift_id,status) VALUES(c.id,slot.id,trim(_payload->>'name'),base,trim(_payload->>'position'),coalesce(_payload->>'department',''),nullif(_payload->>'shift_id','')::uuid,CASE WHEN slot.paid_at IS NOT NULL THEN 'active' ELSE 'pending_activation' END) RETURNING id INTO target;
    res:=jsonb_build_object('id',target,'status',CASE WHEN slot.paid_at IS NOT NULL THEN 'active' ELSE 'pending_activation' END,'cost',CASE WHEN slot.paid_at IS NOT NULL THEN 0 ELSE 50 END);
   END IF;
  END IF;
 ELSIF _operation='set_employee_enabled' THEN
 IF role_name NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_payload->'enabled')<>'boolean' OR _payload->'enabled' IS NULL THEN RAISE EXCEPTION 'Indica el estado'; END IF;
 UPDATE attendance_employees SET enabled=(_payload->>'enabled')::boolean WHERE id=(_payload->>'id')::uuid AND company_id=c.id AND status='active' RETURNING id INTO target;
 IF target IS NULL THEN RAISE EXCEPTION 'La activación permanece pendiente'; END IF; res:=jsonb_build_object('ok',true);
 ELSIF _operation='set_member_enabled' THEN
 SELECT * INTO membership FROM attendance_members WHERE id=(_payload->>'id')::uuid AND company_id=c.id FOR UPDATE;
 IF membership.id IS NULL OR membership.status<>'active' OR membership.user_id=me OR role_name='guard_terminal' OR (membership.role='executive_terminal' AND role_name<>'owner') OR (role_name='supervisor' AND (membership.role<>'guard_terminal' OR membership.invited_by<>me)) THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_payload->'enabled')<>'boolean' OR _payload->'enabled' IS NULL THEN RAISE EXCEPTION 'Indica el estado'; END IF;
 UPDATE attendance_members SET enabled=(_payload->>'enabled')::boolean WHERE id=membership.id; res:=jsonb_build_object('ok',true);
 ELSIF _operation='scan' THEN
 main:=trim(_payload->>'qr');
 SELECT e.* INTO emp FROM attendance_employees e LEFT JOIN attendance_slots s ON s.id=e.slot_id LEFT JOIN qard_sub_qr q ON q.id=e.personal_card_id WHERE e.company_id=c.id AND e.status='active' AND e.enabled AND (s.card_number=main OR (q.qard_number=main AND q.estado='activa' AND q.sub_index=0)) LIMIT 1 FOR UPDATE OF e;
 IF emp.id IS NULL THEN RAISE EXCEPTION 'Tarjeta no activa o no pertenece a esta empresa'; END IF;
 chosen:=_payload->>'action'; IF chosen IS NULL OR chosen NOT IN ('entry','break','return','exit','extra_exit','remote') THEN RAISE EXCEPTION 'Elige una acción'; END IF;
 SELECT * INTO last_event FROM attendance_events WHERE employee_id=emp.id ORDER BY occurred_at DESC LIMIT 1;
 IF last_event.occurred_at>stamp-interval '3 seconds' THEN RAISE EXCEPTION 'Espera un momento antes de escanear otra vez'; END IF;
 IF chosen='remote' THEN
  IF _payload->>'latitude' IS NULL OR _payload->>'longitude' IS NULL OR (_payload->>'latitude')::float8 NOT BETWEEN -90 AND 90 OR (_payload->>'longitude')::float8 NOT BETWEEN -180 AND 180 OR coalesce((_payload->>'gps_age_ms')::integer,999999)>30000 OR (_payload->>'gps_age_ms')::integer<0 THEN RAISE EXCEPTION 'Remoto requiere ubicación GPS reciente'; END IF;
  chosen:=CASE WHEN (SELECT action FROM public.attendance_events WHERE employee_id=emp.id AND action IN ('remote_start','remote_end','exit','extra_exit') ORDER BY occurred_at DESC LIMIT 1)='remote_start' THEN 'remote_end' ELSE 'remote_start' END;
 END IF;
 INSERT INTO attendance_events(company_id,employee_id,actor_id,action,occurred_at,latitude,longitude,gps_accuracy,lot,operation_key) VALUES(c.id,emp.id,me,chosen,stamp,CASE WHEN chosen LIKE 'remote_%' THEN (_payload->>'latitude')::float8 END,CASE WHEN chosen LIKE 'remote_%' THEN (_payload->>'longitude')::float8 END,CASE WHEN chosen LIKE 'remote_%' THEN (_payload->>'gps_accuracy')::float8 END,left(_payload->>'lot',100),_key);
 res:=jsonb_build_object('ok',true,'name',emp.name,'action',chosen,'occurred_at',stamp,'suggestion',CASE WHEN chosen IN ('entry','return') THEN 'break' WHEN chosen='break' THEN 'return' WHEN chosen='remote_start' THEN 'remote' ELSE 'entry' END);
 ELSIF _operation='accept_invite' THEN res:=jsonb_build_object('ok',true);
 ELSE RAISE EXCEPTION 'Acción desconocida'; END IF;
 SELECT hash INTO prev_hash FROM attendance_audit WHERE company_id=c.id ORDER BY created_at DESC,id DESC LIMIT 1;
 INSERT INTO attendance_audit(company_id,actor_id,operation,payload,previous_hash,hash,created_at) VALUES(c.id,me,_operation,_payload,prev_hash,encode(digest(coalesce(prev_hash,'')||c.id::text||me::text||_operation||_payload::text||stamp::text,'sha256'),'hex'),stamp);
 INSERT INTO attendance_receipts(company_id,actor_id,operation_key,operation,payload,result) VALUES(c.id,me,_key,_operation,_payload,res); RETURN res;
END $function$;

CREATE OR REPLACE FUNCTION attendance_private.dispatch(_company uuid, _operation text, _payload jsonb, _key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$ DECLARE r text; target uuid; res jsonb; old public.attendance_receipts; prev text; stamp timestamptz:=clock_timestamp(); normalized_rfc text; BEGIN
 IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 IF _operation NOT IN ('update_employee','save_lot') THEN
  IF _operation='scan' AND nullif(_payload->>'lot','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM attendance_lots WHERE company_id=_company AND name=_payload->>'lot') THEN RAISE EXCEPTION 'Lote no registrado'; END IF;
  IF _operation='save_shift' THEN IF jsonb_typeof(_payload->'working_days')<>'array' OR jsonb_array_length(_payload->'working_days')=0 OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(_payload->'working_days') d WHERE d::integer NOT BETWEEN 0 AND 6) THEN RAISE EXCEPTION 'Selecciona los días laborables'; END IF; res:=attendance_private.attendance_command(_company,_operation,_payload,_key); UPDATE public.attendance_shifts SET working_days=ARRAY(SELECT d::integer FROM jsonb_array_elements_text(_payload->'working_days') d) WHERE id=(res->>'id')::uuid AND company_id=_company; RETURN res; END IF; RETURN attendance_private.attendance_command(_company,_operation,_payload,_key);
 END IF;
 PERFORM 1 FROM attendance_companies WHERE id=_company FOR UPDATE; r:=attendance_role(_company);
 IF r IS NULL OR r NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 SELECT * INTO old FROM attendance_receipts WHERE actor_id=auth.uid() AND operation_key=_key;
 IF FOUND THEN IF old.company_id<>_company OR old.operation<>_operation OR old.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF; RETURN old.result; END IF;
 IF _operation='save_lot' THEN
  IF coalesce(length(trim(_payload->>'name')),0) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Escribe el nombre del lote'; END IF;
  INSERT INTO attendance_lots(company_id,name) VALUES(_company,trim(_payload->>'name')) RETURNING id INTO target; res:=jsonb_build_object('id',target);
 ELSE
  IF coalesce(length(trim(_payload->>'name')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(_payload->>'position')),0) NOT BETWEEN 1 AND 120 OR coalesce(length(_payload->>'department'),0)>100 THEN RAISE EXCEPTION 'Completa nombre y puesto'; END IF;
  normalized_rfc:=upper(trim(_payload->>'rfc'));
  IF normalized_rfc IS NULL OR normalized_rfc !~ '^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$' THEN RAISE EXCEPTION 'Ingresa un RFC válido de 12 o 13 caracteres'; END IF;
  IF nullif(_payload->>'shift_id','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=(_payload->>'shift_id')::uuid AND company_id=_company) THEN RAISE EXCEPTION 'Turno de otra empresa'; END IF;
  UPDATE attendance_employees SET name=trim(_payload->>'name'),rfc=normalized_rfc,position=trim(_payload->>'position'),department=coalesce(_payload->>'department',''),shift_id=nullif(_payload->>'shift_id','')::uuid WHERE id=(_payload->>'id')::uuid AND company_id=_company AND status IN ('active','pending_activation') RETURNING id INTO target;
  IF target IS NULL THEN RAISE EXCEPTION 'Empleado no disponible'; END IF; res:=jsonb_build_object('id',target,'ok',true);
 END IF;
 SELECT hash INTO prev FROM attendance_audit WHERE company_id=_company ORDER BY created_at DESC,id DESC LIMIT 1;
 INSERT INTO attendance_audit(company_id,actor_id,operation,payload,previous_hash,hash,created_at) VALUES(_company,auth.uid(),_operation,_payload,prev,encode(digest(coalesce(prev,'')||_company::text||auth.uid()::text||_operation||_payload::text||stamp::text,'sha256'),'hex'),stamp);
 INSERT INTO attendance_receipts(company_id,actor_id,operation_key,operation,payload,result) VALUES(_company,auth.uid(),_key,_operation,_payload,res);RETURN res;
END $function$;