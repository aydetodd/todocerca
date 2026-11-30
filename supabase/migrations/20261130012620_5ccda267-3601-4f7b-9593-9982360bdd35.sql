ALTER POLICY terminal_session_owner_read ON public.terminal_chofer_sesiones USING (owner_id=(SELECT auth.uid()) AND COALESCE((SELECT auth.jwt()->>'is_anonymous'),'false')='false');
ALTER POLICY terminal_report_owner_read ON public.terminal_chofer_reportes USING (owner_id=(SELECT auth.uid()) AND COALESCE((SELECT auth.jwt()->>'is_anonymous'),'false')='false');
CREATE INDEX terminal_session_driver ON public.terminal_chofer_sesiones(chofer_id);
CREATE INDEX terminal_session_product ON public.terminal_chofer_sesiones(producto_id);
