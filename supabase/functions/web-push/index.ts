import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { p256 } from 'npm:@noble/curves@1.8.1/p256';
import webpush from 'npm:web-push@3.6.7';
import { z } from 'npm:zod@3';
import { buildPushEncryptedMessage } from './pushPreview.ts';

const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000001';
const VAPID_SUBJECT = 'mailto:soporte@todocerca.mx';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function bytesToBigInt(bytes: Uint8Array): bigint {
  let result = 0n;
  for (const byte of bytes) result = (result << 8n) | BigInt(byte);
  return result;
}

function bigIntTo32Bytes(value: bigint): Uint8Array {
  const out = new Uint8Array(32);
  let v = value;
  for (let i = 31; i >= 0; i--) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

let cachedVapid: { publicKey: string; privateKey: string } | null = null;

async function getVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  if (cachedVapid) return cachedVapid;
  const seed = Deno.env.get('PUSH_VAPID_SEED');
  if (!seed || seed.length < 32) {
    throw new Error('PUSH_VAPID_SEED no configurado');
  }
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`todocerca-vapid-v1:${seed}`)),
  );
  const scalar = (bytesToBigInt(digest) % (p256.CURVE.n - 1n)) + 1n;
  const privBytes = bigIntTo32Bytes(scalar);
  const pubBytes = p256.getPublicKey(privBytes, false);
  cachedVapid = {
    publicKey: toBase64Url(pubBytes),
    privateKey: toBase64Url(privBytes),
  };
  webpush.setVapidDetails(VAPID_SUBJECT, cachedVapid.publicKey, cachedVapid.privateKey);
  return cachedVapid;
}

const SubscribeSchema = z.object({
  action: z.literal('subscribe'),
  subscription: z.object({
    endpoint: z.string().url().max(2048).refine((v) => v.startsWith('https://'), 'URL debe usar HTTPS'),
    keys: z.object({
      p256dh: z.string().min(16).max(512),
      auth: z.string().min(8).max(256),
    }),
  }),
  user_agent: z.string().max(300).optional(),
});

const UnsubscribeSchema = z.object({
  action: z.literal('unsubscribe'),
  endpoint: z.string().url().max(2048),
});

const PeerNamesSchema = z.object({
  action: z.literal('peer_names'),
  user_ids: z.array(z.string().uuid()).max(100),
});

const NotifyMessageSchema = z.object({
  action: z.literal('notify_message'),
  message_id: z.string().uuid(),
  receiver_id: z.string().uuid(),
});

const TestPushSchema = z.object({
  action: z.literal('test_push'),
  endpoint: z.string().url().max(2048).optional(),
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const vapid = await getVapidKeys();

    if (req.method === 'GET') {
      return json({ publicKey: vapid.publicKey });
    }

    const body = await req.json().catch(() => ({}));
    const action = typeof body?.action === 'string' ? body.action : '';

    if (action === 'public_key') {
      return json({ publicKey: vapid.publicKey });
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const getAuthUser = async () => {
      const header = req.headers.get('Authorization') ?? '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      if (!token) return null;
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data?.user) return null;
      return data.user;
    };

    if (action === 'subscribe') {
      const user = await getAuthUser();
      if (!user) return json({ error: 'No autenticado' }, 401);
      const parsed = SubscribeSchema.safeParse(body);
      if (!parsed.success) return json({ error: 'Suscripción inválida' }, 400);

      const { endpoint, keys } = parsed.data.subscription;
      const { error } = await admin
        .from('push_subscriptions')
        .upsert(
          {
            user_id: user.id,
            endpoint,
            p256dh: keys.p256dh,
            auth: keys.auth,
            user_agent: parsed.data.user_agent ?? req.headers.get('user-agent')?.slice(0, 300) ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'endpoint' },
        );
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === 'unsubscribe') {
      const user = await getAuthUser();
      if (!user) return json({ error: 'No autenticado' }, 401);
      const parsed = UnsubscribeSchema.safeParse(body);
      if (!parsed.success) return json({ error: 'Solicitud inválida' }, 400);

      const { error } = await admin
        .from('push_subscriptions')
        .delete()
        .eq('endpoint', parsed.data.endpoint)
        .eq('user_id', user.id);
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === 'peer_names') {
      const user = await getAuthUser();
      if (!user) return json({ error: 'No autenticado' }, 401);
      const parsed = PeerNamesSchema.safeParse(body);
      if (!parsed.success) return json({ error: 'Lista de usuarios inválida' }, 400);

      const uniqueIds = [...new Set(parsed.data.user_ids)];
      if (uniqueIds.length === 0) return json({ names: {} });

      const allowed = new Set<string>([user.id]);
      const [{ data: msgs }, { data: contacts }] = await Promise.all([
        admin
          .from('messages')
          .select('sender_id,receiver_id')
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .limit(500),
        admin
          .from('user_contacts')
          .select('contact_user_id,nickname')
          .eq('user_id', user.id),
      ]);

      const nicknames = new Map<string, string>();
      for (const c of contacts ?? []) {
        allowed.add(c.contact_user_id);
        if (c.nickname?.trim()) nicknames.set(c.contact_user_id, c.nickname.trim());
      }
      for (const m of msgs ?? []) {
        if (m.sender_id) allowed.add(m.sender_id);
        if (m.receiver_id) allowed.add(m.receiver_id);
      }

      const permittedIds = uniqueIds.filter((id) => allowed.has(id) && id !== SYSTEM_USER_ID);
      const names: Record<string, string> = {};
      if (uniqueIds.includes(SYSTEM_USER_ID)) names[SYSTEM_USER_ID] = 'TodoCerca';

      if (permittedIds.length > 0) {
        const { data: profiles } = await admin
          .from('profiles')
          .select('user_id,apodo,nombre')
          .in('user_id', permittedIds);
        for (const p of profiles ?? []) {
          const label = nicknames.get(p.user_id) || p.apodo?.trim() || p.nombre?.trim() || 'Usuario';
          names[p.user_id] = label;
        }
      }
      return json({ names });
    }

    if (action === 'notify_message') {
      const parsed = NotifyMessageSchema.safeParse(body);
      if (!parsed.success) return json({ error: 'Datos de notificación inválidos' }, 400);

      const cronHeader = req.headers.get('x-cron-secret') ?? '';
      let authorized = false;
      if (cronHeader) {
        const { data: cronRow } = await admin
          .from('app_cron_secret')
          .select('secret')
          .eq('id', true)
          .maybeSingle();
        if (cronRow?.secret && timingSafeEqual(cronHeader, cronRow.secret)) {
          authorized = true;
        }
      }

      const { data: msg } = await admin
        .from('messages')
        .select('id,sender_id,receiver_id,is_panic,message')
        .eq('id', parsed.data.message_id)
        .maybeSingle();

      if (!msg || msg.receiver_id !== parsed.data.receiver_id || msg.sender_id === msg.receiver_id) {
        return json({ ok: true, sent: 0 });
      }

      if (!authorized) {
        const user = await getAuthUser();
        if (!user || user.id !== msg.sender_id) {
          return json({ error: 'No autorizado' }, 401);
        }
      }

      const { data: subs } = await admin
        .from('push_subscriptions')
        .select('id,endpoint,p256dh,auth')
        .eq('user_id', msg.receiver_id);

      if (!subs || subs.length === 0) {
        return json({ ok: true, sent: 0 });
      }

      let senderLabel = 'TodoCerca';
      if (msg.sender_id && msg.sender_id !== SYSTEM_USER_ID) {
        const { data: senderProfile } = await admin
          .from('profiles')
          .select('apodo,nombre')
          .eq('user_id', msg.sender_id)
          .maybeSingle();
        senderLabel = senderProfile?.apodo?.trim() || senderProfile?.nombre?.trim() || 'un contacto';
      }

      const isSystem = msg.sender_id === SYSTEM_USER_ID;
      const { data: receiverKeys, error: receiverKeysError } = await admin
        .from('messaging_device_keys')
        .select('id')
        .eq('user_id', msg.receiver_id);
      if (receiverKeysError) console.error('[web-push] No se pudieron acotar las llaves del aviso.');
      const encryptedMessage = !msg.is_panic && !receiverKeysError
        ? buildPushEncryptedMessage(msg.message, (receiverKeys ?? []).map((key) => key.id))
        : null;
      const payload = JSON.stringify({
        title: msg.is_panic
          ? 'Alerta de emergencia en TodoCerca'
          : isSystem
            ? 'Aviso oficial de TodoCerca'
            : `${senderLabel.slice(0, 80)}:`,
        body: msg.is_panic
          ? 'Abre TodoCerca de inmediato.'
          : 'Toca para abrir tus mensajes en TodoCerca.',
        url: '/mensajes',
        tag: msg.is_panic ? 'todocerca-sos' : `todocerca-msg-${msg.id}`,
        // Only bounded ciphertext for the receiving account crosses push
        // providers. The device alone opens it with its local private key.
        ...(encryptedMessage
          ? { encryptedMessage, senderId: msg.sender_id, receiverId: msg.receiver_id }
          : {}),
      });

      let sent = 0;
      let failed = 0;
      const staleIds: string[] = [];

      await Promise.all(
        subs.map(async (sub) => {
          try {
            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
              payload,
              { TTL: 86400, urgency: 'high' },
            );
            sent++;
          } catch (err: unknown) {
            const statusCode = (err as { statusCode?: number })?.statusCode;
            if (statusCode === 404 || statusCode === 410) {
              staleIds.push(sub.id);
            } else {
              failed++;
              console.error('[web-push] send failed:', statusCode ?? err);
            }
          }
        }),
      );

      if (staleIds.length > 0) {
        await admin.from('push_subscriptions').delete().in('id', staleIds);
      }

      return json({ ok: true, sent, failed, pruned: staleIds.length });
    }

    if (action === 'test_push') {
      const user = await getAuthUser();
      if (!user) return json({ error: 'No autenticado' }, 401);
      const parsed = TestPushSchema.safeParse(body);
      if (!parsed.success) return json({ error: 'Solicitud inválida' }, 400);

      let query = admin
        .from('push_subscriptions')
        .select('id,endpoint,p256dh,auth')
        .eq('user_id', user.id);
      if (parsed.data.endpoint) {
        query = query.eq('endpoint', parsed.data.endpoint);
      }
      const { data: subs } = await query;
      if (!subs || subs.length === 0) {
        return json({ ok: false, sent: 0, failed: 0, pruned: 0, reason: 'no_subscription' });
      }

      const payload = JSON.stringify({
        title: 'Prueba de aviso en TodoCerca',
        body: 'Si ves esto, este celular ya puede avisarte aunque la app esté cerrada.',
        url: '/mensajes',
        tag: `todocerca-test-${Date.now()}`,
      });

      let sent = 0;
      let failed = 0;
      let lastStatusCode: number | null = null;
      const staleIds: string[] = [];

      await Promise.all(
        subs.map(async (sub) => {
          try {
            const res = await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
              payload,
              { TTL: 300, urgency: 'high' },
            );
            lastStatusCode = res.statusCode;
            sent++;
          } catch (err: unknown) {
            const statusCode = (err as { statusCode?: number })?.statusCode ?? null;
            lastStatusCode = statusCode;
            if (statusCode === 404 || statusCode === 410) {
              staleIds.push(sub.id);
            } else {
              failed++;
              console.error('[web-push] test_push failed:', statusCode ?? err);
            }
          }
        }),
      );

      if (staleIds.length > 0) {
        await admin.from('push_subscriptions').delete().in('id', staleIds);
      }

      return json({ ok: sent > 0, sent, failed, pruned: staleIds.length, statusCode: lastStatusCode });
    }

    return json({ error: 'Acción no reconocida' }, 400);
  } catch (err) {
    console.error('[web-push] Error:', err);
    return json({ error: err instanceof Error ? err.message : 'Error interno' }, 500);
  }
});