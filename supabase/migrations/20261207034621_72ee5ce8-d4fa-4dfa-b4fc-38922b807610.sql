CREATE OR REPLACE FUNCTION public.attendance_validate() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 NEW.updated_at=now();
 IF TG_TABLE_NAME='attendance_members' THEN
  IF NEW.role NOT IN ('executive_terminal','supervisor','guard_terminal') OR NEW.status NOT IN ('pending','active','revoked') THEN RAISE EXCEPTION 'Invalid membership'; END IF;
 ELSIF TG_TABLE_NAME='attendance_slots' THEN
  IF NEW.sub_index NOT BETWEEN 11 AND 99 OR NEW.card_type<>'attendance_only' OR NEW.daily_spending_limit<>0 OR NEW.deposit_transfer_limit<>0 OR NEW.card_number !~ '^[0-9]{16}$' OR right(NEW.card_number,2)<>lpad(NEW.sub_index::text,2,'0') THEN RAISE EXCEPTION 'Attendance cards cannot hold payment limits or reserved suffixes'; END IF;
 ELSIF TG_TABLE_NAME='attendance_axes' THEN
  IF NEW.ordinal NOT BETWEEN 1 AND 1000 OR NEW.principal_number !~ '^[0-9]{14}00$' THEN RAISE EXCEPTION 'Invalid axis'; END IF;
 ELSIF TG_TABLE_NAME='attendance_employees' THEN
  IF NEW.personal_card_id IS NOT NULL OR NEW.slot_id IS NULL OR NEW.status NOT IN ('active','pending_activation','inactive') OR NOT EXISTS(SELECT 1 FROM public.attendance_slots s WHERE s.id=NEW.slot_id AND s.company_id=NEW.company_id AND s.sub_index BETWEEN 11 AND 99) THEN RAISE EXCEPTION 'Employee requires an isolated attendance badge 11–99'; END IF;
 END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.attendance_validate() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_validate() TO service_role;