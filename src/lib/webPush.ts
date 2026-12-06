import { supabase } from '@/integrations/supabase/client';
import {
  arrayBufferToBase64Url,
  detectPushEnvironment,
  urlBase64ToUint8Array,
  type PushEnvironment,
} from './webPushHelpers';

export { detectPushEnvironment, urlBase64ToUint8Array, type PushEnvironment };

export interface PushStatus {
  env: PushEnvironment;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
}

let cachedPublicKey: string | null = null;
const peerNameCache = new Map<string, string>();

async function fetchVapidPublicKey(): Promise<string> {
  if (cachedPublicKey) return cachedPublicKey;
  const { data, error } = await supabase.functions.invoke('web-push', {
    body: { action: 'public_key' },
  });
  if (error || !data?.publicKey) {
    throw new Error('No se pudo obtener la llave de avisos.');
  }
  cachedPublicKey = String(data.publicKey);
  return cachedPublicKey;
}

async function getReadyRegistration(): Promise<ServiceWorkerRegistration> {
  let reg = await navigator.serviceWorker.getRegistration('/');
  if (!reg) {
    reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  }
  await navigator.serviceWorker.ready;
  return reg;
}

async function registerBrowserSubscription(): Promise<boolean> {
  const reg = await getReadyRegistration();
  const publicKey = await fetchVapidPublicKey();
  const expectedKey = urlBase64ToUint8Array(publicKey);

  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    const existingKey = arrayBufferToBase64Url(sub.options?.applicationServerKey ?? null);
    if (existingKey && existingKey !== publicKey) {
      await sub.unsubscribe().catch(() => {});
      sub = null;
    }
  }

  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: expectedKey,
    });
  }

  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('El navegador no devolvió una suscripción válida.');
  }

  const { error } = await supabase.functions.invoke('web-push', {
    body: {
      action: 'subscribe',
      subscription: {
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      },
      user_agent: navigator.userAgent.slice(0, 300),
    },
  });
  if (error) throw error;
  return true;
}

export async function getPushStatus(): Promise<PushStatus> {
  const env = detectPushEnvironment();
  if (env !== 'supported') {
    return { env, permission: 'unsupported', subscribed: false };
  }
  const permission = Notification.permission;
  if (permission !== 'granted') {
    return { env, permission, subscribed: false };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    return { env, permission, subscribed: Boolean(sub) };
  } catch {
    return { env, permission, subscribed: false };
  }
}

export async function syncExistingPushSubscription(): Promise<boolean> {
  if (detectPushEnvironment() !== 'supported') return false;
  if (Notification.permission !== 'granted') return false;
  try {
    return await registerBrowserSubscription();
  } catch {
    return false;
  }
}

export async function enablePushNotifications(): Promise<{ ok: boolean; reason?: string }> {
  const env = detectPushEnvironment();
  if (env === 'ios-browser-tab') {
    return { ok: false, reason: 'En iPhone, agrega TodoCerca a tu pantalla de inicio desde Safari para activar avisos.' };
  }
  if (env !== 'supported') {
    return { ok: false, reason: 'Este navegador no soporta avisos con la app cerrada.' };
  }
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission !== 'granted') {
    return { ok: false, reason: 'Permiso denegado. Activa las notificaciones en la configuración del navegador.' };
  }
  try {
    await registerBrowserSubscription();
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'No se pudieron activar los avisos.' };
  }
}

export async function fetchPeerNames(userIds: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(userIds.filter(Boolean))];
  const missing = unique.filter((id) => !peerNameCache.has(id));
  if (missing.length > 0) {
    try {
      const { data, error } = await supabase.functions.invoke('web-push', {
        body: { action: 'peer_names', user_ids: missing },
      });
      if (!error && data?.names && typeof data.names === 'object') {
        for (const [id, name] of Object.entries(data.names as Record<string, string>)) {
          if (typeof name === 'string' && name.trim()) {
            peerNameCache.set(id, name.trim());
          }
        }
      }
    } catch {
      // Keep graceful fallback
    }
  }
  const out: Record<string, string> = {};
  for (const id of unique) {
    const cached = peerNameCache.get(id);
    if (cached) out[id] = cached;
  }
  return out;
}