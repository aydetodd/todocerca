DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('terminal_private.snapshot()'::regprocedure);
 d:=replace(d,'c.user_id=uid AND c.is_active AND u.is_active AND a.fecha<=today AND c.proveedor_id=u.proveedor_id','c.user_id=uid AND c.is_active AND u.is_active AND a.fecha<=today AND a.fecha=(SELECT max(current_assignment.fecha) FROM asignaciones_chofer current_assignment WHERE current_assignment.chofer_id=c.id AND current_assignment.fecha<=today) AND c.proveedor_id=u.proveedor_id');
 d:=replace(d,'c.user_id=uid AND v.fecha=today AND c.transport_type','c.user_id=uid AND (v.fecha=today OR (v.estado=''en_curso'' AND v.session_id=(sess->>''id'')::uuid)) AND c.transport_type');
 EXECUTE d;
 d:=pg_get_functiondef('terminal_private.action(text,uuid,text,double precision,double precision,uuid)'::regprocedure);
 d:=replace(d,'IF EXISTS(SELECT 1 FROM viajes_realizados x JOIN choferes_empresa ce ON ce.id=x.chofer_id WHERE','IF a.fecha IS DISTINCT FROM (SELECT max(current_assignment.fecha) FROM asignaciones_chofer current_assignment WHERE current_assignment.chofer_id=c.id AND current_assignment.fecha<=today) THEN RAISE EXCEPTION ''Asignación anterior no vigente''; END IF;'||chr(10)||'  IF EXISTS(SELECT 1 FROM viajes_realizados x JOIN choferes_empresa ce ON ce.id=x.chofer_id WHERE');
 EXECUTE d;
END $$;