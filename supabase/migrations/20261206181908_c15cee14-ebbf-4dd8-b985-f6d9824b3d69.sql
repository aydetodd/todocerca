CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON public.push_subscriptions(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can view own push subscriptions"
  ON public.push_subscriptions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can insert own push subscriptions"
  ON public.push_subscriptions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can update own push subscriptions"
  ON public.push_subscriptions FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can delete own push subscriptions"
  ON public.push_subscriptions FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.upsert_push_subscription(
  p_endpoint TEXT,
  p_p256dh TEXT,
  p_auth TEXT,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para activar avisos.';
  END IF;
  IF p_endpoint IS NULL OR length(trim(p_endpoint)) < 16 OR length(p_endpoint) > 2048 OR p_endpoint NOT LIKE 'https://%' THEN
    RAISE EXCEPTION 'Dirección de notificación inválida.';
  END IF;
  IF p_p256dh IS NULL OR length(trim(p_p256dh)) < 16 OR length(p_p256dh) > 512 THEN
    RAISE EXCEPTION 'Llave de suscripción inválida.';
  END IF;
  IF p_auth IS NULL OR length(trim(p_auth)) < 8 OR length(p_auth) > 256 THEN
    RAISE EXCEPTION 'Token de suscripción inválido.';
  END IF;

  INSERT INTO public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, updated_at)
  VALUES (v_uid, trim(p_endpoint), trim(p_p256dh), trim(p_auth), left(coalesce(p_user_agent, ''), 300), now())
  ON CONFLICT (endpoint) DO UPDATE
    SET user_id = EXCLUDED.user_id,
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        user_agent = EXCLUDED.user_agent,
        updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_push_subscription(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_push_subscription(TEXT, TEXT, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_push_subscription(p_endpoint TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;
  DELETE FROM public.push_subscriptions
  WHERE endpoint = trim(p_endpoint)
    AND user_id = auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public.delete_push_subscription(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_push_subscription(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.messaging_inbox()
RETURNS TABLE(
  sender_id UUID,
  sender_apodo TEXT,
  last_message TEXT,
  last_message_time TIMESTAMP WITH TIME ZONE,
  unread_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH allowed AS (
    SELECT m.*,
           CASE WHEN m.sender_id = auth.uid() THEN m.receiver_id ELSE m.sender_id END AS peer
    FROM public.messages m
    WHERE (m.sender_id = auth.uid() OR m.receiver_id = auth.uid())
      AND (m.source_company_id IS NULL OR public.attendance_role(m.source_company_id) IN ('owner', 'executive_terminal'))
  ),
  totals AS (
    SELECT peer,
           count(*) FILTER (WHERE receiver_id = auth.uid() AND is_read IS DISTINCT FROM true) AS unread
    FROM allowed
    GROUP BY peer
  ),
  latest AS (
    SELECT DISTINCT ON (peer) peer, message, created_at
    FROM allowed
    WHERE peer IS NOT NULL
    ORDER BY peer, created_at DESC, id DESC
  )
  SELECT
    latest.peer,
    coalesce(nullif(trim(p.apodo), ''), nullif(trim(p.nombre), ''), 'Usuario'),
    latest.message,
    latest.created_at,
    totals.unread
  FROM latest
  JOIN totals ON totals.peer = latest.peer
  LEFT JOIN public.profiles p ON p.user_id = latest.peer
  ORDER BY latest.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.messaging_inbox() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.messaging_inbox() TO authenticated;

CREATE OR REPLACE FUNCTION public.messaging_peer_names(p_user_ids UUID[])
RETURNS TABLE(user_id UUID, display_name TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.user_id,
    coalesce(nullif(trim(p.apodo), ''), nullif(trim(p.nombre), ''), 'Usuario') AS display_name
  FROM public.profiles p
  WHERE auth.uid() IS NOT NULL
    AND p.user_id = ANY(coalesce(p_user_ids, ARRAY[]::UUID[]))
    AND (
      p.user_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.messages m
        WHERE (m.sender_id = auth.uid() AND m.receiver_id = p.user_id)
           OR (m.receiver_id = auth.uid() AND m.sender_id = p.user_id)
      )
      OR EXISTS (
        SELECT 1 FROM public.user_contacts c
        WHERE c.user_id = auth.uid() AND c.contact_user_id = p.user_id
      )
    );
$$;

REVOKE ALL ON FUNCTION public.messaging_peer_names(UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.messaging_peer_names(UUID[]) TO authenticated;