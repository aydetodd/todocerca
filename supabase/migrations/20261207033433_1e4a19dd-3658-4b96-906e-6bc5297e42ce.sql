ALTER TABLE public.attendance_companies ADD COLUMN rfc text, ADD COLUMN address text;
CREATE SEQUENCE attendance_private.card_axis_sequence;
REVOKE ALL ON SEQUENCE attendance_private.card_axis_sequence FROM PUBLIC, anon, authenticated;
GRANT ALL ON SEQUENCE attendance_private.card_axis_sequence TO service_role;
CREATE OR REPLACE FUNCTION public.attendance_company_validate() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF coalesce(length(trim(NEW.name)),0) NOT BETWEEN 1 AND 120 OR coalesce(length(trim(NEW.rfc)),0) NOT BETWEEN 12 AND 13 OR coalesce(length(trim(NEW.address)),0) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Completa Nombre o Razón Social, RFC y Dirección'; END IF;
 NEW.name:=trim(NEW.name); NEW.rfc:=upper(trim(NEW.rfc)); NEW.address:=trim(NEW.address); NEW.updated_at:=now(); RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.attendance_company_validate() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER attendance_company_registration BEFORE INSERT OR UPDATE OF name,rfc,address ON public.attendance_companies FOR EACH ROW EXECUTE FUNCTION public.attendance_company_validate();
DO $migration$
DECLARE body text; original text; a integer; b integer;
BEGIN
 body:=pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure); original:=body;
 body:=replace(body,'seq integer;','seq bigint;');
 body:=replace(body,$old$IF NOT EXISTS(SELECT 1 FROM qard_sub_qr WHERE titular_user_id=me AND sub_index=0) THEN RAISE EXCEPTION 'Necesitas una QaRd Principal 00'; END IF;$old$,$new$IF coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
  IF coalesce(length(trim(_payload->>'rfc')),0) NOT BETWEEN 12 AND 13 OR coalesce(length(trim(_payload->>'address')),0) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Completa RFC y Dirección'; END IF;$new$);
 body:=replace(body,'INSERT INTO attendance_companies(owner_id,name) VALUES(me,trim(_payload->>''name''))','INSERT INTO attendance_companies(owner_id,name,rfc,address) VALUES(me,trim(_payload->>''name''),upper(trim(_payload->>''rfc'')),trim(_payload->>''address''))');
 body:=replace(body,'SELECT * INTO c FROM attendance_companies WHERE owner_id=me; RETURN jsonb_build_object(''id'',c.id);','SELECT * INTO c FROM attendance_companies WHERE owner_id=me; IF NOT EXISTS(SELECT 1 FROM attendance_axes WHERE company_id=c.id) THEN PERFORM attendance_private.attendance_command(c.id,''generate_axes'',''{"employees":89}''::jsonb,gen_random_uuid()); END IF; RETURN jsonb_build_object(''id'',c.id);');
 a:=strpos(body,'  SELECT qard_number INTO main FROM qard_sub_qr WHERE titular_user_id=me AND sub_index=0;');
 b:=strpos(body,'   INSERT INTO attendance_axes(company_id,ordinal,principal_number)');
 IF a=0 OR b<=a THEN RAISE EXCEPTION 'Axis allocator source changed'; END IF;
 body:=substring(body,1,a-1)||$new$  FOR i IN existing+1..n LOOP
   LOOP
    seq:=nextval('attendance_private.card_axis_sequence'); IF seq>999999999999 THEN RAISE EXCEPTION 'Numeración agotada'; END IF;
    base:='98'||lpad(seq::text,12,'0');
    EXIT WHEN NOT EXISTS(SELECT 1 FROM attendance_axes WHERE principal_number=base||'00') AND NOT EXISTS(SELECT 1 FROM qard_sub_qr WHERE left(qard_number,14)=base);
   END LOOP;
$new$||substring(body,b);
 body:=replace(body,$old$'Te invitaron al Reloj checador digital de '||c.name||'. Abre https://todocerca.mx/asistencia'$old$,$new$'Te invitaron al Reloj checador digital de '||c.name||'. Abre '||CASE WHEN chosen='guard_terminal' THEN 'https://todocerca.mx/terminal-asistencia' ELSE 'https://todocerca.mx/asistencia' END$new$);
 body:=replace(body,$old$IF _operation='activate_employee' THEN RAISE EXCEPTION 'Activación $50 pendiente: conecta Detecno antes de cobrar. No se descontó dinero.';$old$,$new$IF _operation='activate_employee' THEN UPDATE attendance_employees SET status='active' WHERE company_id=c.id AND id=(_payload->>'id')::uuid AND status='pending_activation' RETURNING id INTO target; IF target IS NULL THEN RAISE EXCEPTION 'Empleado no disponible'; END IF; res:=jsonb_build_object('id',target,'status','active','cost',0);$new$);
 body:=replace(body,'IF nullif(item->>''personal_number'','''') IS NOT NULL THEN','IF nullif(item->>''personal_number'','''') IS NOT NULL THEN RAISE EXCEPTION ''Usa un gafete de asistencia 11–99, no una tarjeta financiera'';');
 body:=replace(body,'IF nullif(_payload->>''personal_number'','''') IS NOT NULL THEN','IF nullif(_payload->>''personal_number'','''') IS NOT NULL THEN RAISE EXCEPTION ''Usa un gafete de asistencia 11–99, no una tarjeta financiera'';');
 body:=replace(body,$old$CASE WHEN slot.paid_at IS NOT NULL THEN 'active' ELSE 'pending_activation' END$old$,$new$'active'$new$);
 body:=replace(body,'CASE WHEN slot.paid_at IS NOT NULL THEN 0 ELSE 50 END','0');
 body:=replace(body,'IF slot.paid_at IS NULL THEN pending:=pending+1; END IF;','');
 body:=replace(body,$old$SELECT * INTO slot FROM attendance_slots WHERE id=(_payload->>'slot_id')::uuid AND company_id=c.id FOR UPDATE;$old$,$new$IF nullif(_payload->>'slot_id','') IS NULL THEN SELECT * INTO slot FROM attendance_slots s WHERE s.company_id=c.id AND NOT EXISTS(SELECT 1 FROM attendance_employees e WHERE e.slot_id=s.id AND e.status IN ('active','pending_activation')) ORDER BY position LIMIT 1 FOR UPDATE;
    ELSE SELECT * INTO slot FROM attendance_slots WHERE id=(_payload->>'slot_id')::uuid AND company_id=c.id FOR UPDATE; END IF;$new$);
 body:=replace(body,$old$ELSIF _operation='scan' THEN$old$,$new$ELSIF _operation='scan' THEN
 IF role_name<>'guard_terminal' THEN RAISE EXCEPTION 'Solo una terminal de lectura invitada puede registrar asistencia' USING ERRCODE='42501'; END IF;$new$);
 IF body=original OR body LIKE '%Necesitas una QaRd Principal 00%' OR body LIKE '%qard_secuencia_municipio%' OR body LIKE '%ELSE 50 END%' THEN RAISE EXCEPTION 'Attendance isolation patch incomplete'; END IF;
 EXECUTE body;
END $migration$;
UPDATE public.attendance_employees SET status='active' WHERE status='pending_activation';