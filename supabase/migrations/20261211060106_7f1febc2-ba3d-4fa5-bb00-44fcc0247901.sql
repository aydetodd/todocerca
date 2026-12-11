DO $$
DECLARE expected integer; c uuid; s uuid; sh public.attendance_shifts;
BEGIN
 SELECT count(*) INTO expected FROM generate_series('2026-01-01'::date,'2027-12-31'::date,interval '1 day') d WHERE attendance_official_holiday_name(d::date) IS NOT NULL;
 IF expected<>14 THEN RAISE EXCEPTION 'Se esperaban 14 festivos en dos años, hay %',expected; END IF;
 IF attendance_official_holiday_name('2026-01-01') IS NULL OR attendance_official_holiday_name('2026-02-02') IS NULL OR attendance_official_holiday_name('2026-03-16') IS NULL OR attendance_official_holiday_name('2026-05-01') IS NULL OR attendance_official_holiday_name('2026-09-16') IS NULL OR attendance_official_holiday_name('2026-11-16') IS NULL OR attendance_official_holiday_name('2026-12-25') IS NULL OR attendance_official_holiday_name('2027-02-01') IS NULL OR attendance_official_holiday_name('2027-03-15') IS NULL OR attendance_official_holiday_name('2027-11-15') IS NULL THEN RAISE EXCEPTION 'Falta un festivo oficial'; END IF;
 INSERT INTO attendance_companies(owner_id,name,holder_name,rfc,address) VALUES(gen_random_uuid(),'PRUEBA TEMPORAL CALENDARIO','Titular temporal','XAXX010101000','Dirección temporal') RETURNING id INTO c;
 INSERT INTO attendance_shifts(company_id,name,start_time,end_time,working_days,day_schedules,rest_weekday) VALUES(c,'Prueba nocturna','22:00','06:00',ARRAY[0],'[{"day":0,"start_time":"22:00","end_time":"06:00","break_start":null,"break_end":null}]',0) RETURNING id INTO s;
 SELECT * INTO sh FROM attendance_shifts WHERE id=s;
 IF attendance_calendar_day_type(c,'2026-12-13',s)<>'mandatory_rest' OR attendance_calendar_day_type(c,'2026-12-25',s)<>'official_holiday' OR attendance_calendar_day_type(c,'2026-12-14',s)<>'normal' THEN RAISE EXCEPTION 'Clasificación de calendario incorrecta'; END IF;
 IF attendance_private.event_workday('2026-12-14 02:00:00-07'::timestamptz,sh)<>'2026-12-13'::date THEN RAISE EXCEPTION 'La jornada nocturna cambió de fecha'; END IF;
 DELETE FROM attendance_shifts WHERE id=s;
 DELETE FROM attendance_companies WHERE id=c;
END;
$$;