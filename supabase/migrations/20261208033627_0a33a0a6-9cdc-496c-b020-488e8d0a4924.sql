DO $$ DECLARE def text:=pg_get_functiondef('attendance_private.presence_command(uuid,text,jsonb,uuid)'::regprocedure); BEGIN
 IF position('AND e.enabled AND s.enabled AND s.card_number' IN def)=0 THEN RAISE EXCEPTION 'Presence validator did not match'; END IF;
 EXECUTE replace(def,'AND e.enabled AND s.enabled AND s.card_number','AND e.enabled AND s.card_number');
END $$;