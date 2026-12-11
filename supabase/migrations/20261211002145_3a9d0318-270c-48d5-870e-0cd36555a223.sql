CREATE OR REPLACE FUNCTION public.sec_can_view_proveedor(_id uuid, _owner uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    _owner = auth.uid()
    OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.productos WHERE proveedor_id = _id)
    OR EXISTS (SELECT 1 FROM public.choferes_empresa WHERE proveedor_id = _id AND user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.favoritos WHERE proveedor_id = _id AND user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.pedidos WHERE proveedor_id = _id AND cliente_user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.citas WHERE proveedor_id = _id AND cliente_user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.contratos_transporte c JOIN public.empresas_transporte e ON e.id = c.empresa_id
               WHERE c.concesionario_id = _id AND e.user_id = auth.uid())
  );
$$;
REVOKE ALL ON FUNCTION public.sec_can_view_proveedor(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sec_can_view_proveedor(uuid, uuid) TO authenticated;

DROP POLICY IF EXISTS "Authenticated can view proveedores" ON public.proveedores;
CREATE POLICY "Visible proveedores" ON public.proveedores FOR SELECT TO authenticated
  USING (public.sec_can_view_proveedor(id, user_id));

DROP POLICY IF EXISTS "Authenticated can view listing comments" ON public.listing_comments;
CREATE POLICY "View comments of visible listings" ON public.listing_comments FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_comments.listing_id
               AND ((l.is_active = true AND l.expires_at > now())
                    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = l.profile_id AND p.user_id = auth.uid())))
  );