DO $$
DECLARE def text; original text;
BEGIN
  def:=pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure); original:=def;
  def:=replace(def,
    $a$IF role_name<>'guard_terminal' THEN RAISE EXCEPTION 'Solo una terminal de lectura invitada puede registrar asistencia' USING ERRCODE='42501'; END IF;$a$,
    $a$IF role_name IS NULL OR role_name NOT IN ('owner','executive_terminal','supervisor','guard_terminal') THEN RAISE EXCEPTION 'Solo personal activo de la empresa puede registrar asistencia' USING ERRCODE='42501'; END IF;$a$);
  IF def=original THEN RAISE EXCEPTION 'No se encontró el candado de lectura en attendance_command'; END IF;
  EXECUTE def;

  def:=pg_get_functiondef('attendance_private.presence_command(uuid,text,jsonb,uuid)'::regprocedure); original:=def;
  def:=replace(def,
    $a$(_operation='verify_presence' AND r<>'guard_terminal')$a$,
    $a$(_operation='verify_presence' AND r NOT IN ('owner','executive_terminal','supervisor','guard_terminal'))$a$);
  IF def=original THEN RAISE EXCEPTION 'No se encontró el candado de presencia'; END IF;
  original:=def;
  def:=replace(def,
    $a$IF member.id IS NULL THEN RAISE EXCEPTION 'Terminal desactivada' USING ERRCODE='42501'; END IF;$a$,
    $a$IF member.id IS NULL AND r='guard_terminal' THEN RAISE EXCEPTION 'Terminal desactivada' USING ERRCODE='42501'; END IF;$a$);
  IF def=original THEN RAISE EXCEPTION 'No se encontró la comprobación de terminal desactivada'; END IF;
  EXECUTE def;

  def:=pg_get_functiondef('attendance_private.presence_snapshot(uuid,date)'::regprocedure); original:=def;
  def:=replace(def,
    $a$r NOT IN ('owner','executive_terminal','guard_terminal')$a$,
    $a$r NOT IN ('owner','executive_terminal','supervisor','guard_terminal')$a$);
  IF def=original THEN RAISE EXCEPTION 'No se encontró el permiso de rondas'; END IF;
  original:=def;
  def:=replace(def,
    $a$CASE WHEN r='guard_terminal' THEN NULL ELSE$a$,
    $a$CASE WHEN r IN ('guard_terminal','supervisor') THEN NULL ELSE$a$);
  IF def=original THEN RAISE EXCEPTION 'No se encontró el conteo esperado de rondas'; END IF;
  EXECUTE def;
END $$;

-- Prueba reversible: el dueño ya no recibe el rechazo de terminal; una cuenta ajena sigue rechazada.
DO $$
DECLARE co uuid; own uuid; card text; outsider uuid; message text; state text; owner_blocked boolean:=false; outsider_blocked boolean:=false; before_events bigint; after_events bigint;
BEGIN
  SELECT c.id,c.owner_id,s.card_number INTO co,own,card FROM public.attendance_companies c
    JOIN public.attendance_employees e ON e.company_id=c.id AND e.status='active' AND e.enabled
    JOIN public.attendance_slots s ON s.id=e.slot_id WHERE s.card_number IS NOT NULL LIMIT 1;
  IF co IS NULL THEN RETURN; END IF;
  SELECT p.user_id INTO outsider FROM public.profiles p WHERE p.user_id<>own AND NOT EXISTS(SELECT 1 FROM public.attendance_members m WHERE m.company_id=co AND m.user_id=p.user_id) LIMIT 1;
  SELECT count(*) INTO before_events FROM public.attendance_events WHERE company_id=co;
  BEGIN
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',own,'role','authenticated','is_anonymous',false)::text,true);
    BEGIN
      PERFORM public.attendance_command(co,'scan',jsonb_build_object('qr',card,'action','entry'),gen_random_uuid());
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS message=MESSAGE_TEXT, state=RETURNED_SQLSTATE;
      IF state='42501' THEN owner_blocked:=true; END IF;
    END;
    IF outsider IS NOT NULL THEN
      PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated','is_anonymous',false)::text,true);
      BEGIN
        PERFORM public.attendance_command(co,'scan',jsonb_build_object('qr',card,'action','entry'),gen_random_uuid());
      EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS state=RETURNED_SQLSTATE;
        IF state='42501' THEN outsider_blocked:=true; END IF;
      END;
    END IF;
    RAISE EXCEPTION 'ROLLBACK_SELF_TERMINAL';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS message=MESSAGE_TEXT;
    IF message<>'ROLLBACK_SELF_TERMINAL' THEN RAISE EXCEPTION '%',message; END IF;
  END;
  PERFORM set_config('request.jwt.claims','',true);
  IF owner_blocked THEN RAISE EXCEPTION 'El dueño sigue sin poder checar como terminal'; END IF;
  IF outsider IS NOT NULL AND NOT outsider_blocked THEN RAISE EXCEPTION 'Una cuenta ajena pudo checar'; END IF;
  SELECT count(*) INTO after_events FROM public.attendance_events WHERE company_id=co;
  IF after_events<>before_events THEN RAISE EXCEPTION 'La prueba dejó checadas'; END IF;
END $$;