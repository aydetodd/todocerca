import { supabase } from '@/integrations/supabase/client';
import {
  arrayBufferToBase64Url,
  detectPushEnvironment,
  isAndroidDevice,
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
  } else {
    await reg.update().catch(() => {});
    if (reg.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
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

export async function resetPushSubscription(): Promise<{ ok: boolean; reason?: string }> {
  const env = detectPushEnvironment();
  if (env !== 'supported') {
    return { ok: false, reason: 'Este navegador no soporta avisos con la app cerrada.' };
  }
  if (Notification.permission !== 'granted') {
    return enablePushNotifications();
  }
  try {
    const reg = await getReadyRegistration();
    const oldSub = await reg.pushManager.getSubscription();
    if (oldSub) {
      const oldEndpoint = oldSub.endpoint;
      await oldSub.unsubscribe().catch(() => {});
      await supabase.functions.invoke('web-push', {
        body: { action: 'unsubscribe', endpoint: oldEndpoint },
      }).catch(() => {});
    }
    await registerBrowserSubscription();
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'No se pudo reconectar este celular.' };
  }
}

export interface PushTestResult {
  status: 'delivered_to_sw' | 'sent_not_received' | 'error';
  message: string;
}

export async function sendTestPush(): Promise<PushTestResult> {
  if (detectPushEnvironment() !== 'supported' || Notification.permission !== 'granted') {
    return { status: 'error', message: 'Primero activa los avisos en este celular.' };
  }
  try {
    await registerBrowserSubscription();
    const reg = await getReadyRegistration();
    const sub = await reg.pushManager.getSubscription();
    if (!sub?.endpoint) {
      return { status: 'error', message: 'No se encontró la conexión de avisos de este celular. Toca Reconectar.' };
    }

    let receivedOnDevice = false;
    let displayFailed = false;
    const waitForSw = new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => {
        navigator.serviceWorker.removeEventListener('message', onMsg);
        resolve(false);
      }, 6000);
      const onMsg = (ev: MessageEvent) => {
        if (ev.data?.type === 'PUSH_RECEIVED' || ev.data?.type === 'PUSH_FAILED') {
          receivedOnDevice = ev.data.type === 'PUSH_RECEIVED';
          displayFailed = ev.data.type === 'PUSH_FAILED';
          window.clearTimeout(timer);
          navigator.serviceWorker.removeEventListener('message', onMsg);
          resolve(receivedOnDevice);
        }
      };
      navigator.serviceWorker.addEventListener('message', onMsg);
    });

    const { data, error } = await supabase.functions.invoke('web-push', {
      body: { action: 'test_push', endpoint: sub.endpoint },
    });
    if (error || !data?.ok) {
      return {
        status: 'error',
        message: 'No se pudo enviar el aviso de prueba. Toca Reconectar y vuelve a intentar.',
      };
    }

    await waitForSw;
    const android = isAndroidDevice();
    if (displayFailed) {
      return {
        status: 'error',
        message: android
          ? 'Android recibió el aviso, pero no pudo mostrarlo. Revisa en Ajustes → Aplicaciones → TodoCerca y Chrome que las notificaciones estén permitidas; después toca Reconectar y prueba de nuevo.'
          : 'El teléfono recibió el aviso, pero el sistema no pudo mostrarlo. Revisa el permiso de notificaciones y vuelve a probar.',
      };
    }
    if (receivedOnDevice) {
      return {
        status: 'delivered_to_sw',
        message: android
          ? 'El aviso llegó a este Android. Si solo suena, mantén presionado el aviso en la cortina de notificaciones → Ajustes → activa Mostrar en pantalla o Notificaciones emergentes; revisa también TodoCerca y Chrome y apaga No molestar.'
          : 'El aviso de prueba llegó a este celular. Si no lo viste arriba, revisa que No molestar esté apagado y las notificaciones de TodoCerca activas.',
      };
    }

    await reg.showNotification('Prueba local en TodoCerca', {
      body: 'El aviso directo funcionó; si no llegó el de internet, toca Reconectar.',
      icon: '/icon-192.png',
      tag: `todocerca-local-test-${Date.now()}`,
      silent: false,
    }).catch(() => {});

    return {
      status: 'sent_not_received',
      message: android
        ? 'El servidor envió el aviso pero este Android no lo recibió todavía. Toca Reconectar y revisa en Ajustes → Aplicaciones → Chrome y TodoCerca que Notificaciones y Batería sin restricciones estén activas.'
        : 'El servidor envió el aviso pero no confirmó llegada. Toca Reconectar y vuelve a probar.',
    };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'No se pudo probar el aviso.',
    };
  }
}

export async function showLocalNotification(opts: {
  title: string;
  body: string;
  tag: string;
  url?: string;
  requireInteraction?: boolean;
}): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;
  const notificationOptions: NotificationOptions = {
    body: opts.body,
    icon: '/icon-192.png',
    tag: opts.tag,
    requireInteraction: opts.requireInteraction ?? false,
    data: { url: opts.url ?? '/mensajes' },
  };
  try {
    if ('serviceWorker' in navigator) {
      const reg = (await navigator.serviceWorker.getRegistration('/')) ?? (await navigator.serviceWorker.ready.catch(() => undefined));
      if (reg?.showNotification) {
        await reg.showNotification(opts.title, notificationOptions);
        return;
      }
    }
  } catch {
    // Fall back below for browsers without active SW
  }
  try {
    new Notification(opts.title, notificationOptions);
  } catch {
    // Android Chrome forbids direct Notification constructor; SW path above handles it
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