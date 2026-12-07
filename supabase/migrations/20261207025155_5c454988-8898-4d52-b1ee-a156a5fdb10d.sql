DO $repair$
DECLARE definition text; wrong text; correct text;
BEGIN
 wrong := 'VALUES(c.id,target,trim(_payload->>''name''),base,trim(_payload->>''position''),trim(_payload->>''position''),coalesce(_payload->>''department'',''''),nullif(_payload->>''shift_id'','''')::uuid)';
 correct := 'VALUES(c.id,target,trim(_payload->>''name''),base,trim(_payload->>''position''),coalesce(_payload->>''department'',''''),nullif(_payload->>''shift_id'','''')::uuid)';
 SELECT pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure) INTO definition;
 IF position(wrong IN definition)=0 THEN RAISE EXCEPTION 'No se encontró el alta que debe corregirse'; END IF;
 EXECUTE replace(definition,wrong,correct);
END $repair$;