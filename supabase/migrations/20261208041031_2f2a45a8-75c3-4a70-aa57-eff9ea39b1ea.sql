DO $patch$
DECLARE def text; original text;
BEGIN
 def:=pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure);
 original:=def;
 def:=replace(def,$old$IF emp.id IS NULL THEN RAISE EXCEPTION 'Tarjeta no activa o no pertenece a esta empresa'; END IF;$old$,$new$IF emp.id IS NULL THEN RAISE EXCEPTION 'Tarjeta no activa o no pertenece a esta empresa'; END IF;
 IF emp.shift_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.attendance_shifts s WHERE s.id=emp.shift_id AND s.archived_at IS NOT NULL) THEN RAISE EXCEPTION 'El turno está archivado. RH debe asignar otro turno antes de checar'; END IF;$new$);
 IF def=original THEN RAISE EXCEPTION 'No se encontró la validación de checada'; END IF;
 EXECUTE def;

 def:=pg_get_functiondef('attendance_private.presence_command(uuid,text,jsonb,uuid)'::regprocedure);
 original:=def;
 def:=replace(def,$old$IF sh.id IS NULL THEN RAISE EXCEPTION 'Turno de otra empresa o no disponible'; END IF;$old$,$new$IF sh.id IS NULL THEN RAISE EXCEPTION 'Turno de otra empresa o no disponible'; END IF;
 IF _operation='verify_presence' AND sh.archived_at IS NOT NULL THEN RAISE EXCEPTION 'El turno está archivado y no admite revisiones'; END IF;$new$);
 IF def=original THEN RAISE EXCEPTION 'No se encontró la validación del turno de revisión'; END IF;
 EXECUTE def;

 def:=pg_get_functiondef('attendance_private.presence_rounds(uuid,date)'::regprocedure);
 original:=def;
 def:=replace(def,$old$WHERE s.company_id=_company AND (j.value->>'day')::integer=extract(dow FROM d)::integer$old$,$new$WHERE s.company_id=_company AND s.archived_at IS NULL AND (j.value->>'day')::integer=extract(dow FROM d)::integer$new$);
 IF def=original THEN RAISE EXCEPTION 'No se encontró la programación de revisiones'; END IF;
 EXECUTE def;

 def:=pg_get_functiondef('attendance_private.attendance_refresh_notices()'::regprocedure);
 original:=def;
 def:=replace(def,$old$WHERE public.attendance_role(sh.company_id) IN ('owner','executive_terminal','guard_terminal')$old$,$new$WHERE sh.archived_at IS NULL AND public.attendance_role(sh.company_id) IN ('owner','executive_terminal','guard_terminal')$new$);
 IF def=original THEN RAISE EXCEPTION 'No se encontró la programación de avisos'; END IF;
 EXECUTE def;
END $patch$;