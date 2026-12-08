ALTER TABLE public.attendance_shifts ALTER COLUMN weekly_limit_hours SET DEFAULT 46;
UPDATE public.attendance_shifts SET weekly_limit_hours=46 WHERE template_hours IS NULL;
DO $$ DECLARE body text; BEGIN
 SELECT pg_get_functiondef('attendance_private.protocol_validate(jsonb)'::regprocedure) INTO body;body:=replace(body,'::numeric,48)','::numeric,46)');EXECUTE body;
 SELECT pg_get_functiondef('attendance_private.protocol_event()'::regprocedure) INTO body;body:=replace(body,'::numeric,48)','::numeric,46)');EXECUTE body;
 SELECT pg_get_functiondef('attendance_private.dispatch(uuid,text,jsonb,uuid)'::regprocedure) INTO body;body:=replace(body,'::numeric,48)','::numeric,46)');EXECUTE body;
END $$;