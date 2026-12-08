DO $$ DECLARE body text; BEGIN
 SELECT pg_get_functiondef('attendance_private.protocol_event()'::regprocedure) INTO body;
 body:=replace(body,'ORDER BY occurred_at DESC LIMIT 1;','ORDER BY occurred_at DESC, CASE WHEN action IN (''exit'',''extra_exit'',''remote_end'') THEN 1 ELSE 0 END LIMIT 1;');
 body:=replace(body,'AND occurred_at>coalesce((SELECT max(occurred_at)','AND occurred_at>=coalesce((SELECT max(occurred_at)');EXECUTE body;
END $$;