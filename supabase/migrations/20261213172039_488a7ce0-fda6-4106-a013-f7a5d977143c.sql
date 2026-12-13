CREATE TABLE public.attendance_policy_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.attendance_companies(id) ON DELETE CASCADE,
  version integer NOT NULL,
  policy jsonb NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, version)
);
GRANT SELECT ON public.attendance_policy_versions TO authenticated;
GRANT ALL ON public.attendance_policy_versions TO service_role;
ALTER TABLE public.attendance_policy_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Directivos ven versiones de política" ON public.attendance_policy_versions FOR SELECT TO authenticated
  USING (public.attendance_role(company_id) IN ('owner','executive_terminal','supervisor'));

ALTER TABLE public.attendance_companies ADD COLUMN IF NOT EXISTS policy_version integer NOT NULL DEFAULT 1;
ALTER TABLE public.attendance_events ADD COLUMN IF NOT EXISTS policy_version integer;

CREATE OR REPLACE FUNCTION attendance_private.policy_json(c public.attendance_companies) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
 SELECT jsonb_build_object('entry_grace_minutes',c.entry_grace_minutes,'break_grace_minutes',c.break_grace_minutes,'return_grace_minutes',c.return_grace_minutes,'exit_grace_minutes',c.exit_grace_minutes,'min_exit_after_entry_minutes',c.min_exit_after_entry_minutes,'weekly_double_overtime_limit_minutes',c.weekly_double_overtime_limit_minutes,'overtime_double_factor',c.overtime_double_factor,'overtime_triple_factor',c.overtime_triple_factor)
$$;

INSERT INTO public.attendance_policy_versions(company_id, version, policy, created_by, created_at)
SELECT c.id, 1, attendance_private.policy_json(c), c.owner_id, c.created_at FROM public.attendance_companies c
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION attendance_private.policy_version_bump() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF TG_OP='UPDATE' AND attendance_private.policy_json(NEW) IS NOT DISTINCT FROM attendance_private.policy_json(OLD) THEN
  NEW.policy_version:=OLD.policy_version; RETURN NEW;
 END IF;
 IF TG_OP='UPDATE' THEN NEW.policy_version:=OLD.policy_version+1; ELSE NEW.policy_version:=1; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION attendance_private.policy_version_record() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF TG_OP='INSERT' OR NEW.policy_version<>OLD.policy_version THEN
  INSERT INTO public.attendance_policy_versions(company_id,version,policy,created_by) VALUES (NEW.id,NEW.policy_version,attendance_private.policy_json(NEW),auth.uid()) ON CONFLICT DO NOTHING;
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER zz_policy_version_bump BEFORE INSERT OR UPDATE ON public.attendance_companies FOR EACH ROW EXECUTE FUNCTION attendance_private.policy_version_bump();
CREATE TRIGGER zz_policy_version_record AFTER INSERT OR UPDATE ON public.attendance_companies FOR EACH ROW EXECUTE FUNCTION attendance_private.policy_version_record();

CREATE OR REPLACE FUNCTION attendance_private.stamp_policy_version() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 SELECT policy_version INTO NEW.policy_version FROM public.attendance_companies WHERE id=NEW.company_id;
 RETURN NEW;
END $$;
CREATE TRIGGER attendance_policy_version_stamp BEFORE INSERT ON public.attendance_events FOR EACH ROW EXECUTE FUNCTION attendance_private.stamp_policy_version();
REVOKE ALL ON FUNCTION attendance_private.policy_version_bump(), attendance_private.policy_version_record(), attendance_private.stamp_policy_version() FROM PUBLIC, anon, authenticated;