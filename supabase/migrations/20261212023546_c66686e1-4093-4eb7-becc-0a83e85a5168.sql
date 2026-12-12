DROP POLICY "Lectura pública de citas_publicas" ON public.citas_publicas;
CREATE POLICY "Disponibilidad de proveedores visibles y citas propias"
ON public.citas_publicas FOR SELECT TO authenticated
USING (
  (SELECT auth.uid()) IS NOT NULL
  AND (
    EXISTS (SELECT 1 FROM public.citas c WHERE c.id = citas_publicas.id)
    OR (
      fecha >= (now() AT TIME ZONE 'America/Hermosillo')::date
      AND fecha <= (now() AT TIME ZONE 'America/Hermosillo')::date + 30
      AND estado <> 'cancelada'
      AND EXISTS (SELECT 1 FROM public.proveedores p WHERE p.id = citas_publicas.proveedor_id)
    )
  )
);
REVOKE SELECT ON public.citas_publicas FROM anon;
GRANT SELECT ON public.citas_publicas TO authenticated;
GRANT ALL ON public.citas_publicas TO service_role;