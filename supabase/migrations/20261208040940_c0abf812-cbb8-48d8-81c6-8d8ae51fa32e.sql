ALTER TABLE public.attendance_shifts ADD COLUMN archived_at timestamp with time zone;

CREATE OR REPLACE FUNCTION attendance_private.shift_lifecycle(_company uuid, _operation text, _payload jsonb, _key uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE me uuid:=auth.uid(); r text; old public.attendance_receipts; sh public.attendance_shifts; used boolean; res jsonb; prev text; stamp timestamptz:=clock_timestamp();
BEGIN
 IF me IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE='42501'; END IF;
 IF _operation NOT IN ('delete_shift','restore_shift') OR _payload IS NULL OR _key IS NULL THEN RAISE EXCEPTION 'Operación de turno inválida'; END IF;
 PERFORM 1 FROM public.attendance_companies WHERE id=_company FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Empresa no disponible' USING ERRCODE='42501'; END IF;
 r:=public.attendance_role(_company);
 IF r IS NULL OR r NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Solo dueño o RH' USING ERRCODE='42501'; END IF;
 SELECT * INTO old FROM public.attendance_receipts WHERE actor_id=me AND operation_key=_key;
 IF FOUND THEN
  IF old.company_id<>_company OR old.operation<>_operation OR old.payload<>_payload THEN RAISE EXCEPTION 'Operación utilizada con otros datos'; END IF;
  RETURN old.result;
 END IF;
 SELECT * INTO sh FROM public.attendance_shifts WHERE id=nullif(_payload->>'id','')::uuid AND company_id=_company FOR UPDATE;
 IF sh.id IS NULL THEN RAISE EXCEPTION 'Turno no disponible'; END IF;
 IF _operation='restore_shift' THEN
  UPDATE public.attendance_shifts SET archived_at=NULL,updated_at=stamp WHERE id=sh.id;
  res:=jsonb_build_object('id',sh.id,'status','active','restored',true);
 ELSE
  used:=EXISTS(SELECT 1 FROM public.attendance_employees e WHERE e.company_id=_company AND e.shift_id=sh.id)
   OR EXISTS(SELECT 1 FROM public.attendance_presence_checks p WHERE p.company_id=_company AND p.shift_id=sh.id)
   OR EXISTS(SELECT 1 FROM public.attendance_events e WHERE e.company_id=_company AND e.employee_snapshot->'shift'->>'id'=sh.id::text);
  IF used THEN
   UPDATE public.attendance_shifts SET archived_at=coalesce(archived_at,stamp),updated_at=stamp WHERE id=sh.id;
   res:=jsonb_build_object('id',sh.id,'status','archived','archived',true,'has_information',true);
  ELSE
   DELETE FROM public.attendance_shifts WHERE id=sh.id;
   res:=jsonb_build_object('id',sh.id,'status','deleted','deleted',true,'has_information',false);
  END IF;
 END IF;
 UPDATE public.attendance_companies SET updated_at=stamp WHERE id=_company;
 SELECT hash INTO prev FROM public.attendance_audit WHERE company_id=_company ORDER BY created_at DESC,id DESC LIMIT 1;
 INSERT INTO public.attendance_audit(company_id,actor_id,operation,payload,previous_hash,hash,created_at) VALUES(_company,me,_operation,_payload,prev,encode(digest(coalesce(prev,'')||_company::text||me::text||_operation||_payload::text||stamp::text,'sha256'),'hex'),stamp);
 INSERT INTO public.attendance_receipts(company_id,actor_id,operation_key,operation,payload,result) VALUES(_company,me,_key,_operation,_payload,res);
 RETURN res;
END
$function$;

REVOKE ALL ON FUNCTION attendance_private.shift_lifecycle(uuid,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.shift_lifecycle(uuid,text,jsonb,uuid) TO service_role;

DO $patch$
DECLARE def text; original text;
BEGIN
 def:=pg_get_functiondef('attendance_private.dispatch(uuid,text,jsonb,uuid)'::regprocedure);
 original:=def;
 def:=replace(def,$old$IF _operation IN ('verify_presence','save_presence_times') THEN RETURN attendance_private.presence_command(_company,_operation,_payload,_key); END IF;$old$,$new$IF _operation IN ('delete_shift','restore_shift') THEN RETURN attendance_private.shift_lifecycle(_company,_operation,_payload,_key); END IF;
 IF _operation IN ('verify_presence','save_presence_times') THEN RETURN attendance_private.presence_command(_company,_operation,_payload,_key); END IF;$new$);
 IF def=original THEN RAISE EXCEPTION 'No se encontró la entrada del ciclo de turnos'; END IF;
 original:=def;
 def:=replace(def,$old$NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=(_payload->>'shift_id')::uuid AND company_id=_company)$old$,$new$NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=(_payload->>'shift_id')::uuid AND company_id=_company AND archived_at IS NULL) AND NOT EXISTS(SELECT 1 FROM attendance_employees WHERE id=nullif(_payload->>'id','')::uuid AND company_id=_company AND shift_id=nullif(_payload->>'shift_id','')::uuid)$new$);
 IF def=original THEN RAISE EXCEPTION 'No se encontró la asignación al editar empleado'; END IF;
 EXECUTE def;

 def:=pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure);
 original:=def;
 def:=replace(def,$old$NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=(item->>'shift_id')::uuid AND company_id=c.id)$old$,$new$NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=(item->>'shift_id')::uuid AND company_id=c.id AND archived_at IS NULL)$new$);
 IF def=original THEN RAISE EXCEPTION 'No se encontró la asignación por importación'; END IF;
 original:=def;
 def:=replace(def,$old$NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=(_payload->>'shift_id')::uuid AND company_id=c.id)$old$,$new$NOT EXISTS(SELECT 1 FROM attendance_shifts WHERE id=(_payload->>'shift_id')::uuid AND company_id=c.id AND archived_at IS NULL)$new$);
 IF def=original THEN RAISE EXCEPTION 'No se encontró la asignación al registrar empleado'; END IF;
 EXECUTE def;

 def:=pg_get_functiondef('attendance_private.presence_command(uuid,text,jsonb,uuid)'::regprocedure);
 original:=def;
 def:=replace(def,$old$IF _operation='save_presence_times' THEN$old$,$new$IF _operation='save_presence_times' THEN
  IF sh.archived_at IS NOT NULL THEN RAISE EXCEPTION 'Restaura el turno antes de cambiar sus revisiones'; END IF;$new$);
 IF def=original THEN RAISE EXCEPTION 'No se encontró la configuración de revisiones'; END IF;
 EXECUTE def;
END $patch$;