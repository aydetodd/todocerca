ALTER TABLE public.attendance_members
  ADD COLUMN IF NOT EXISTS geofence_lat double precision,
  ADD COLUMN IF NOT EXISTS geofence_lng double precision,
  ADD COLUMN IF NOT EXISTS geofence_radius_m integer,
  ADD COLUMN IF NOT EXISTS geofence_kind text,
  ADD COLUMN IF NOT EXISTS last_lat double precision,
  ADD COLUMN IF NOT EXISTS last_lng double precision,
  ADD COLUMN IF NOT EXISTS last_accuracy double precision,
  ADD COLUMN IF NOT EXISTS last_position_at timestamptz;
ALTER TABLE public.attendance_members DROP CONSTRAINT IF EXISTS attendance_members_geofence_check;
ALTER TABLE public.attendance_members ADD CONSTRAINT attendance_members_geofence_check CHECK (
  (geofence_lat IS NULL AND geofence_lng IS NULL AND geofence_radius_m IS NULL AND geofence_kind IS NULL)
  OR (geofence_lat BETWEEN -90 AND 90 AND geofence_lng BETWEEN -180 AND 180 AND geofence_radius_m BETWEEN 20 AND 5000 AND geofence_kind IN ('office','packing','field')));

CREATE OR REPLACE FUNCTION public.attendance_distance_m(a_lat float8,a_lng float8,b_lat float8,b_lng float8)
RETURNS float8 LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT 2*6371000*asin(sqrt(power(sin(radians(b_lat-a_lat)/2),2)+cos(radians(a_lat))*cos(radians(b_lat))*power(sin(radians(b_lng-a_lng)/2),2)))
$$;

-- Managers (levels above the terminal) list terminal geofences
CREATE OR REPLACE FUNCTION public.attendance_terminal_geofences(_company uuid)
RETURNS TABLE(member_id uuid, latitude float8, longitude float8, radius_m int, kind text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF public.attendance_role(_company) NOT IN ('owner','executive_terminal','supervisor') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT m.id,m.geofence_lat,m.geofence_lng,m.geofence_radius_m,m.geofence_kind FROM attendance_members m WHERE m.company_id=_company AND m.role='guard_terminal' AND m.status<>'revoked';
END $$;

CREATE OR REPLACE FUNCTION public.attendance_set_terminal_geofence(_company uuid,_member uuid,_lat float8,_lng float8,_radius int,_kind text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF public.attendance_role(_company) NOT IN ('owner','executive_terminal','supervisor') THEN RAISE EXCEPTION 'Solo los niveles superiores pueden poner la geocerca' USING ERRCODE='42501'; END IF;
 UPDATE attendance_members SET geofence_lat=_lat,geofence_lng=_lng,geofence_radius_m=CASE WHEN _lat IS NULL THEN NULL ELSE _radius END,geofence_kind=CASE WHEN _lat IS NULL THEN NULL ELSE _kind END,updated_at=now()
  WHERE id=_member AND company_id=_company AND role='guard_terminal' AND status<>'revoked';
 IF NOT FOUND THEN RAISE EXCEPTION 'Terminal no encontrada' USING ERRCODE='P0002'; END IF;
END $$;

-- The terminal reads its own geofence and reports its position
CREATE OR REPLACE FUNCTION public.attendance_terminal_position(_company uuid,_lat float8,_lng float8,_accuracy float8)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m attendance_members;
BEGIN
 IF _lat IS NOT NULL AND (_lat NOT BETWEEN -90 AND 90 OR _lng NOT BETWEEN -180 AND 180) THEN RAISE EXCEPTION 'Ubicación inválida' USING ERRCODE='22023'; END IF;
 UPDATE attendance_members SET last_lat=coalesce(_lat,last_lat),last_lng=coalesce(_lng,last_lng),last_accuracy=coalesce(_accuracy,last_accuracy),last_position_at=CASE WHEN _lat IS NULL THEN last_position_at ELSE now() END
  WHERE company_id=_company AND user_id=auth.uid() AND role='guard_terminal' AND status='active' RETURNING * INTO m;
 IF m.id IS NULL THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('latitude',m.geofence_lat,'longitude',m.geofence_lng,'radius_m',m.geofence_radius_m,'kind',m.geofence_kind,
  'distance_m',CASE WHEN m.geofence_lat IS NOT NULL AND m.last_lat IS NOT NULL THEN round(public.attendance_distance_m(m.geofence_lat,m.geofence_lng,m.last_lat,m.last_lng)) END);
END $$;

-- Server-side enforcement: a terminal with a geofence only registers marks while inside it
CREATE OR REPLACE FUNCTION public.attendance_events_geofence_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m attendance_members;
BEGIN
 IF NEW.action LIKE 'remote_%' THEN RETURN NEW; END IF;
 SELECT * INTO m FROM attendance_members WHERE company_id=NEW.company_id AND user_id=NEW.actor_id AND role='guard_terminal' AND status='active' LIMIT 1;
 IF m.id IS NULL OR m.geofence_lat IS NULL THEN RETURN NEW; END IF;
 IF m.last_position_at IS NULL OR m.last_position_at < now()-interval '2 minutes' THEN
  RAISE EXCEPTION 'La terminal no tiene ubicación reciente. Activa el GPS.' USING ERRCODE='P0001'; END IF;
 IF public.attendance_distance_m(m.geofence_lat,m.geofence_lng,m.last_lat,m.last_lng) > m.geofence_radius_m THEN
  RAISE EXCEPTION 'Terminal fuera de la geocerca. No se registró.' USING ERRCODE='P0001'; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_attendance_events_geofence ON public.attendance_events;
CREATE TRIGGER trg_attendance_events_geofence BEFORE INSERT ON public.attendance_events FOR EACH ROW EXECUTE FUNCTION public.attendance_events_geofence_guard();

REVOKE EXECUTE ON FUNCTION public.attendance_terminal_geofences(uuid), public.attendance_set_terminal_geofence(uuid,uuid,float8,float8,int,text), public.attendance_terminal_position(uuid,float8,float8,float8), public.attendance_events_geofence_guard() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.attendance_terminal_geofences(uuid), public.attendance_set_terminal_geofence(uuid,uuid,float8,float8,int,text), public.attendance_terminal_position(uuid,float8,float8,float8) TO authenticated;