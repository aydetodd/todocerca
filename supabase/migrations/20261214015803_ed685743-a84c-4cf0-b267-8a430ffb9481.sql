DO $patch$
DECLARE original text; modified text;
BEGIN
  original:=pg_get_functiondef('attendance_private.dispatch_without_policies(uuid,text,jsonb,uuid)'::regprocedure);
  modified:=replace(
    original,
    $old$IF _operation='create_company' THEN RETURN attendance_private.dispatch_without_tests(_company,_operation,_payload,_key); END IF;$old$,
    $new$IF _operation IN ('create_company','accept_invite') THEN RETURN attendance_private.dispatch_without_tests(_company,_operation,_payload,_key); END IF;$new$
  );
  IF modified=original THEN RAISE EXCEPTION 'No se encontró el bloqueo previo de invitaciones pendientes'; END IF;
  EXECUTE modified;
END
$patch$;

DO $test$
DECLARE
  fixture_company uuid:=gen_random_uuid();
  fixture_owner uuid:=gen_random_uuid();
  invited uuid:=gen_random_uuid();
  outsider uuid:=gen_random_uuid();
  result jsonb;
  message text;
BEGIN
  BEGIN
    INSERT INTO public.attendance_companies(id,owner_id,name,holder_name,rfc,address)
    VALUES(fixture_company,fixture_owner,'Prueba temporal de invitación','Titular temporal','XAXX010101000','Dirección temporal');
    INSERT INTO public.attendance_members(company_id,user_id,role,invited_by,status,enabled)
    VALUES(fixture_company,invited,'guard_terminal',fixture_owner,'pending',true);

    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated','is_anonymous',false)::text,true);
    BEGIN
      result:=public.attendance_command(fixture_company,'accept_invite','{}'::jsonb,gen_random_uuid());
      RAISE EXCEPTION 'Una cuenta ajena aceptó la invitación';
    EXCEPTION WHEN OTHERS THEN
      message:=SQLERRM;
      IF message<>'Invitación no disponible' THEN RAISE EXCEPTION 'Rechazo ajeno incorrecto: %',message; END IF;
    END;
    IF NOT EXISTS(SELECT 1 FROM public.attendance_members WHERE company_id=fixture_company AND user_id=invited AND status='pending') THEN
      RAISE EXCEPTION 'El intento ajeno modificó la invitación';
    END IF;

    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',invited,'role','authenticated','is_anonymous',false)::text,true);
    result:=public.attendance_command(fixture_company,'accept_invite','{}'::jsonb,gen_random_uuid());
    IF coalesce((result->>'ok')::boolean,false) IS NOT TRUE THEN RAISE EXCEPTION 'La invitación propia no fue aceptada'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.attendance_members WHERE company_id=fixture_company AND user_id=invited AND status='active' AND enabled) THEN
      RAISE EXCEPTION 'La invitación propia no quedó activa';
    END IF;
    IF public.attendance_role(fixture_company)<>'guard_terminal' THEN RAISE EXCEPTION 'La terminal aceptada no recibió su acceso operativo'; END IF;

    RAISE EXCEPTION 'ROLLBACK_INVITE_FIXTURE';
  EXCEPTION WHEN OTHERS THEN
    message:=SQLERRM;
    IF message<>'ROLLBACK_INVITE_FIXTURE' THEN RAISE EXCEPTION '%',message; END IF;
  END;
  IF EXISTS(SELECT 1 FROM public.attendance_companies WHERE id=fixture_company)
    OR EXISTS(SELECT 1 FROM public.attendance_members WHERE company_id=fixture_company)
    OR EXISTS(SELECT 1 FROM public.attendance_receipts WHERE company_id=fixture_company)
    OR EXISTS(SELECT 1 FROM public.attendance_audit WHERE company_id=fixture_company) THEN
    RAISE EXCEPTION 'Quedaron datos temporales de la prueba';
  END IF;
END
$test$;