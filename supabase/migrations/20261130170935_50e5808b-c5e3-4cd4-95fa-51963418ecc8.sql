DROP POLICY IF EXISTS "terminal_chofer_pausas_owner_select" ON public.terminal_chofer_pausas;
CREATE POLICY "terminal_chofer_pausas_owner_select"
  ON public.terminal_chofer_pausas
  FOR SELECT TO authenticated
  USING (
    owner_id = (SELECT auth.uid() AS uid)
    AND COALESCE((SELECT (auth.jwt() ->> 'is_anonymous'::text)), 'false'::text) = 'false'::text
  );

CREATE INDEX IF NOT EXISTS terminal_chofer_pausas_chofer_id_idx
  ON public.terminal_chofer_pausas (chofer_id);

CREATE INDEX IF NOT EXISTS terminal_chofer_pausas_session_id_idx
  ON public.terminal_chofer_pausas (session_id);

CREATE INDEX IF NOT EXISTS terminal_chofer_pausas_viaje_id_idx
  ON public.terminal_chofer_pausas (viaje_id);