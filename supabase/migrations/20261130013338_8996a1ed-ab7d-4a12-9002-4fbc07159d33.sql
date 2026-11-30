REVOKE ALL ON public.terminal_chofer_sesiones,public.terminal_chofer_reportes FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.terminal_chofer_sesiones,public.terminal_chofer_reportes TO authenticated;
GRANT ALL ON public.terminal_chofer_sesiones,public.terminal_chofer_reportes TO service_role;
DO $$ DECLARE f record; d text; BEGIN
 FOR f IN SELECT p.oid FROM pg_proc p WHERE p.pronamespace='terminal_private'::regnamespace AND p.proname IN ('snapshot','action','scan') LOOP
  d:=pg_get_functiondef(f.oid);
  d:=replace(d,'IF uid IS NULL THEN', 'IF uid IS NULL OR COALESCE(auth.jwt()->>''is_anonymous'',''false'')=''true'' OR public.cuenta_esta_bloqueada(uid) THEN');
  IF d LIKE '%CREATE OR REPLACE FUNCTION terminal_private.action(%' THEN
   d:=replace(d,'''date'',s.jornada_date','''date'',today');
   d:=replace(d,'vt.fecha=s.jornada_date','vt.fecha=today');
   d:=replace(d,'VALUES(uid,s.id,s.jornada_date,COALESCE(rep','VALUES(uid,s.id,today,COALESCE(rep');
  END IF;
  EXECUTE d;
 END LOOP;
END $$;
