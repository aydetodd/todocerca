ALTER TABLE public.attendance_members ADD COLUMN enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.attendance_employees ADD COLUMN enabled boolean NOT NULL DEFAULT true;
DO $m$ DECLARE original text; modified text; BEGIN
 original:=pg_get_functiondef('public.attendance_validate()'::regprocedure);
 modified:=replace(original,$p$NEW.role NOT IN ('executive_terminal','guard_terminal')$p$,$p$NEW.role NOT IN ('executive_terminal','supervisor','guard_terminal')$p$);
 IF modified=original THEN RAISE EXCEPTION 'Expected membership validation missing'; END IF;
 EXECUTE modified;
END $m$;
CREATE OR REPLACE FUNCTION attendance_private.attendance_role(_company uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $f$
 WITH RECURSIVE chain AS (
 SELECT m.user_id,m.invited_by,m.enabled,m.status,ARRAY[m.user_id] path FROM attendance_members m WHERE m.company_id=_company AND m.user_id=auth.uid()
 UNION ALL SELECT p.user_id,p.invited_by,p.enabled,p.status,c.path||p.user_id FROM attendance_members p JOIN chain c ON p.user_id=c.invited_by WHERE p.company_id=_company AND NOT p.user_id=ANY(c.path)
 )
 SELECT CASE WHEN c.owner_id=auth.uid() THEN 'owner' ELSE (SELECT m.role FROM attendance_members m WHERE m.company_id=c.id AND m.user_id=auth.uid() AND m.status='active' AND m.enabled AND NOT EXISTS(SELECT 1 FROM chain WHERE NOT enabled OR status<>'active')) END FROM attendance_companies c WHERE c.id=_company AND auth.uid() IS NOT NULL AND NOT coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
$f$;
DO $m$ DECLARE original text; modified text; BEGIN
 original:=pg_get_functiondef('attendance_private.attendance_command(uuid,text,jsonb,uuid)'::regprocedure);
 modified:=replace(original,$p$chosen:=_payload->>'role'; IF chosen IS NULL OR chosen NOT IN ('guard_terminal','executive_terminal') OR role_name='guard_terminal' OR (chosen='executive_terminal' AND role_name<>'owner')$p$,$p$chosen:=_payload->>'role'; IF chosen IS NULL OR chosen NOT IN ('guard_terminal','executive_terminal','supervisor') OR role_name='guard_terminal' OR (chosen='executive_terminal' AND role_name<>'owner') OR (chosen='supervisor' AND role_name NOT IN ('owner','executive_terminal'))$p$);
 IF modified=original THEN RAISE EXCEPTION 'Expected invite rule missing'; END IF;
 modified:=replace(modified,$p$IF membership.role='executive_terminal' AND role_name<>'owner' THEN$p$,$p$IF membership.id IS NOT NULL AND (membership.user_id=me OR (membership.role='executive_terminal' AND role_name<>'owner') OR (role_name='supervisor' AND (membership.role<>'guard_terminal' OR membership.invited_by<>me))) THEN$p$);
 modified:=replace(modified,$p$invited_by=excluded.invited_by,status='pending';$p$,$p$invited_by=excluded.invited_by,status='pending',enabled=true;$p$);
 modified:=replace(modified,$p$IF role_name NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin permiso'$p$,$p$IF role_name NOT IN ('owner','executive_terminal','supervisor') THEN RAISE EXCEPTION 'Sin permiso'$p$);
 modified:=replace(modified,$p$IF membership.id IS NULL OR (membership.role='executive_terminal' AND role_name<>'owner') THEN$p$,$p$IF membership.id IS NULL OR membership.user_id=me OR (membership.role='executive_terminal' AND role_name<>'owner') OR (role_name='supervisor' AND (membership.role<>'guard_terminal' OR membership.invited_by<>me)) THEN$p$);
 modified:=replace(modified,$p$UPDATE attendance_members SET status='revoked' WHERE id=membership.id;$p$,$p$WITH RECURSIVE descendants AS (SELECT user_id FROM attendance_members WHERE id=membership.id UNION SELECT m.user_id FROM attendance_members m JOIN descendants d ON m.invited_by=d.user_id WHERE m.company_id=c.id) UPDATE attendance_members SET status='revoked',enabled=false WHERE company_id=c.id AND user_id IN (SELECT user_id FROM descendants);$p$);
 modified:=replace(modified,$p$e.company_id=c.id AND e.status='active' AND$p$,$p$e.company_id=c.id AND e.status='active' AND e.enabled AND$p$);
 modified:=replace(modified,$p$ELSIF _operation='scan' THEN$p$, $branch$ELSIF _operation='set_employee_enabled' THEN
 IF role_name NOT IN ('owner','executive_terminal') THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_payload->'enabled')<>'boolean' OR _payload->'enabled' IS NULL THEN RAISE EXCEPTION 'Indica el estado'; END IF;
 UPDATE attendance_employees SET enabled=(_payload->>'enabled')::boolean WHERE id=(_payload->>'id')::uuid AND company_id=c.id AND status='active' RETURNING id INTO target;
 IF target IS NULL THEN RAISE EXCEPTION 'La activación permanece pendiente'; END IF; res:=jsonb_build_object('ok',true);
 ELSIF _operation='set_member_enabled' THEN
 SELECT * INTO membership FROM attendance_members WHERE id=(_payload->>'id')::uuid AND company_id=c.id FOR UPDATE;
 IF membership.id IS NULL OR membership.status<>'active' OR membership.user_id=me OR role_name='guard_terminal' OR (membership.role='executive_terminal' AND role_name<>'owner') OR (role_name='supervisor' AND (membership.role<>'guard_terminal' OR membership.invited_by<>me)) THEN RAISE EXCEPTION 'Sin permiso' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_payload->'enabled')<>'boolean' OR _payload->'enabled' IS NULL THEN RAISE EXCEPTION 'Indica el estado'; END IF;
 UPDATE attendance_members SET enabled=(_payload->>'enabled')::boolean WHERE id=membership.id; res:=jsonb_build_object('ok',true);
 ELSIF _operation='scan' THEN$branch$);
 modified:=replace(modified,$p$'Te invitaron a Asistencia de '$p$,$p$'Te invitaron al Reloj checador digital de '$p$);
 EXECUTE modified;
END $m$;
CREATE OR REPLACE FUNCTION attendance_private.slots_page(_company uuid,_page integer,_search text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $f$
 BEGIN IF attendance_role(_company) NOT IN ('owner','executive_terminal') OR attendance_role(_company) IS NULL THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 IF _page<1 OR _page>1000 OR length(_search)>120 THEN RAISE EXCEPTION 'Página inválida'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT s.id,s.position,s.sub_index,s.card_number,a.ordinal axis_ordinal,(s.paid_at IS NOT NULL) paid,e.id employee_id,e.name,e.status,e.enabled FROM attendance_slots s JOIN attendance_axes a ON a.id=s.axis_id LEFT JOIN attendance_employees e ON e.slot_id=s.id AND e.status IN ('active','pending_activation') WHERE s.company_id=_company AND (coalesce(_search,'')='' OR e.name ILIKE '%'||_search||'%' OR s.sub_index::text=_search) ORDER BY s.position LIMIT 89 OFFSET (_page-1)*89) x);
 END $f$;
DO $m$ DECLARE original text; modified text; BEGIN
 original:=pg_get_functiondef('attendance_private.attendance_snapshot(uuid,date)'::regprocedure);
 modified:=replace(original,$p$IF r='guard_terminal' THEN RETURN out_data; END IF;$p$,$branch$IF r='guard_terminal' THEN RETURN out_data; END IF;
 IF r='supervisor' THEN RETURN out_data||jsonb_build_object('members',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',m.id,'role',m.role,'status',m.status,'enabled',m.enabled,'name',coalesce(p.nombre,p.apodo),'can_manage',true)),'[]'::jsonb) FROM attendance_members m LEFT JOIN profiles p ON p.user_id=m.user_id WHERE m.company_id=_company AND m.invited_by=auth.uid() AND m.role='guard_terminal')); END IF;$branch$);
 IF modified=original THEN RAISE EXCEPTION 'Expected snapshot guard missing'; END IF;
 modified:=replace(modified,$p$'personal_card_id'-'slot_id'$p$,$p$'personal_card_id'-'slot_id'||jsonb_build_object('card_number',coalesce((SELECT card_number FROM attendance_slots WHERE id=e.slot_id),(SELECT qard_number FROM qard_sub_qr WHERE id=e.personal_card_id)),'sub_index',(SELECT sub_index FROM attendance_slots WHERE id=e.slot_id))$p$);
 modified:=replace(modified,$p$'role',m.role,'status',m.status,'name'$p$,$p$'role',m.role,'status',m.status,'enabled',m.enabled,'can_manage',m.user_id<>auth.uid() AND (r='owner' OR m.role<>'executive_terminal'),'name'$p$);
 modified:=replace(modified,$p$'capacity',(SELECT count(*) FROM attendance_slots WHERE company_id=_company)$p$,$p$'capacity',(SELECT count(*) FROM attendance_slots WHERE company_id=_company),'available_slots',(SELECT count(*) FROM attendance_slots s WHERE s.company_id=_company AND NOT EXISTS(SELECT 1 FROM attendance_employees e WHERE e.slot_id=s.id AND e.status IN ('active','pending_activation')))$p$);
 EXECUTE modified;
 original:=pg_get_functiondef('attendance_private.snapshot_full(uuid,date)'::regprocedure);
 modified:=replace(original,$p$res->>'role'='guard_terminal'$p$,$p$res->>'role' IN ('guard_terminal','supervisor')$p$); EXECUTE modified;
END $m$;
CREATE OR REPLACE FUNCTION public.attendance_touch_company() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $f$ BEGIN UPDATE attendance_companies SET updated_at=clock_timestamp() WHERE id=NEW.company_id; RETURN NEW; END $f$;
REVOKE ALL ON FUNCTION public.attendance_touch_company() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER attendance_member_touch AFTER INSERT OR UPDATE ON public.attendance_members FOR EACH ROW EXECUTE FUNCTION public.attendance_touch_company();
REVOKE ALL ON FUNCTION attendance_private.attendance_role(uuid),attendance_private.slots_page(uuid,integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION attendance_private.attendance_role(uuid),attendance_private.slots_page(uuid,integer,text) TO authenticated,service_role;