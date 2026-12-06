DROP FUNCTION IF EXISTS public.upsert_push_subscription(TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.delete_push_subscription(TEXT);
DROP FUNCTION IF EXISTS public.messaging_peer_names(UUID[]);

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
SET search_path = public
AS $$
  WITH allowed AS (
    SELECT m.*,
           CASE WHEN m.sender_id = auth.uid() THEN m.receiver_id ELSE m.sender_id END AS peer
    FROM public.messages m
    WHERE m.sender_id = auth.uid() OR m.receiver_id = auth.uid()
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

DROP POLICY IF EXISTS "Users can view own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can insert own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can update own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can delete own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Service role manages push subscriptions" ON public.push_subscriptions;

REVOKE ALL ON public.push_subscriptions FROM anon, authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;

CREATE POLICY "Service role manages push subscriptions"
  ON public.push_subscriptions FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.trg_messages_web_push()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, net
AS $$
DECLARE
  v_secret TEXT;
BEGIN
  IF NEW.receiver_id IS NULL OR NEW.receiver_id = NEW.sender_id THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.push_subscriptions WHERE user_id = NEW.receiver_id
  ) THEN
    RETURN NEW;
  END IF;

  SELECT secret INTO v_secret FROM public.app_cron_secret WHERE id = true;
  IF v_secret IS NULL THEN
    RETURN NEW;
  END IF;

  BEGIN
    PERFORM net.http_post(
      url := 'https://kijwxiumskwztbjahuhv.supabase.co/functions/v1/web-push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', v_secret
      ),
      body := jsonb_build_object(
        'action', 'notify_message',
        'message_id', NEW.id,
        'receiver_id', NEW.receiver_id
      ),
      timeout_milliseconds := 5000
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_messages_web_push() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_messages_web_push_insert ON public.messages;
CREATE TRIGGER trg_messages_web_push_insert
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_messages_web_push();