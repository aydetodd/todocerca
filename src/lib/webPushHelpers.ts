export type PushEnvironment = 'supported' | 'ios-browser-tab' | 'unsupported';
export const MESSAGE_NOTICE_DURATION_MS = 11000;

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

export function arrayBufferToBase64Url(buf: ArrayBuffer | null): string {
  if (!buf) return '';
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function detectPushEnvironment(
  ua = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  standalone = typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)')?.matches ||
      Boolean((navigator as unknown as { standalone?: boolean })?.standalone)),
  hasApis = typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window,
): PushEnvironment {
  const isIOS = /iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
  if (isIOS && !standalone) return 'ios-browser-tab';
  if (hasApis) return 'supported';
  return 'unsupported';
}

export function isAndroidDevice(ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''): boolean {
  return /Android/i.test(ua);
}

export function buildMessageNotificationTag(messageId?: string | null, isPanic = false): string {
  if (isPanic) return 'todocerca-sos';
  return messageId ? `todocerca-msg-${messageId}` : 'todocerca-msg';
}