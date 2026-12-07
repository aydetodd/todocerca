CREATE OR REPLACE FUNCTION attendance_private.next_qard_axis_number(_owner uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'attendance_private'
AS $function$
DECLARE
 v_pp text; v_ee text; v_mmm text; v_next integer; v_base text;
BEGIN
 SELECT * INTO v_pp,v_ee,v_mmm FROM public.qard_bucket_for_user(_owner);
 IF v_pp !~ '^[0-9]{2}$' OR v_ee !~ '^[0-9]{2}$' OR v_mmm !~ '^[0-9]{3}$' THEN
  RAISE EXCEPTION 'No se pudo determinar país, estado y municipio de la Cuenta Eje';
 END IF;
 LOOP
  INSERT INTO public.qard_secuencia_municipio(pp,ee,mmm,next_id)
  VALUES(v_pp,v_ee,v_mmm,2)
  ON CONFLICT(pp,ee,mmm) DO UPDATE SET next_id=qard_secuencia_municipio.next_id+1
  RETURNING next_id-1 INTO v_next;
  IF v_next>9999999 THEN RAISE EXCEPTION 'Numeración municipal agotada'; END IF;
  v_base:=v_pp||v_ee||v_mmm||lpad(v_next::text,7,'0');
  EXIT WHEN NOT EXISTS(SELECT 1 FROM public.profiles WHERE qard_number=v_base||'00')
   AND NOT EXISTS(SELECT 1 FROM public.qard_sub_qr WHERE left(qard_number,14)=v_base)
   AND NOT EXISTS(SELECT 1 FROM public.attendance_axes WHERE left(principal_number,14)=v_base);
 END LOOP;
 RETURN v_base||'00';
END
$function$;
REVOKE ALL ON FUNCTION attendance_private.next_qard_axis_number(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION attendance_private.next_qard_axis_number(uuid) TO service_role;

DO $migration$
DECLARE body text; original text;
BEGIN
 body:=pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure);
 original:=body;
 body:=replace(body,$old$   LOOP
    seq:=nextval('attendance_private.card_axis_sequence'); IF seq>999999999999 THEN RAISE EXCEPTION 'Numeración agotada'; END IF;
    base:='98'||lpad(seq::text,12,'0');
    EXIT WHEN NOT EXISTS(SELECT 1 FROM attendance_axes WHERE principal_number=base||'00') AND NOT EXISTS(SELECT 1 FROM qard_sub_qr WHERE left(qard_number,14)=base);
   END LOOP;$old$,$new$   main:=attendance_private.next_qard_axis_number(c.owner_id);
   base:=left(main,14);$new$);
 IF body=original OR body LIKE '%card_axis_sequence%' OR body LIKE '%base:=''98''%' THEN RAISE EXCEPTION 'No se pudo sustituir el generador anterior'; END IF;
 EXECUTE body;
END $migration$;

DO $correction$
DECLARE axis record; corrected text;
BEGIN
 FOR axis IN
  SELECT a.id,a.company_id,c.owner_id
  FROM public.attendance_axes a
  JOIN public.attendance_companies c ON c.id=a.company_id
  WHERE a.principal_number LIKE '98%'
  ORDER BY c.id,a.ordinal
 LOOP
  corrected:=attendance_private.next_qard_axis_number(axis.owner_id);
  UPDATE public.attendance_slots
  SET card_number=left(corrected,14)||lpad(sub_index::text,2,'0')
  WHERE axis_id=axis.id;
  UPDATE public.attendance_axes SET principal_number=corrected WHERE id=axis.id;
 END LOOP;
END $correction$;

DROP SEQUENCE attendance_private.card_axis_sequence;