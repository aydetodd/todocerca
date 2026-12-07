// Service Worker (PWA)
// NOTE: Avoid caching Vite /src modules or JS chunks to prevent mixed-version React runtime (black screen).

const CACHE_NAME = 'todocerca-v44-web-push';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/splash.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => {
      // If any asset fails to cache (e.g. missing splash), continue install.
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => (key === CACHE_NAME ? Promise.resolve() : caches.delete(key))))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never cache cross-origin requests
  if (url.origin !== self.location.origin) return;

  // Never cache Vite dev modules/chunks (prevents mixed versions)
  if (
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@vite/') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.includes('/.vite/')
  ) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // Navigations: network-first, fallback to cached HTML shell
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          return res;
        })
        .catch(async () => {
          const cached = await caches.match('/index.html');
          return cached || (await caches.match('/'));
        })
    );
    return;
  }

  // Scripts/styles: always prefer network to avoid stale JS/CSS
  if (req.destination === 'script' || req.destination === 'style') {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).catch(() => caches.match(req))
    );
    return;
  }

  // Images/fonts: cache-first
  if (req.destination === 'image' || req.destination === 'font') {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((res) => {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            return res;
          })
          .catch(() => cached);
      })
    );
    return;
  }

  // Default: network-first, fallback to cache
  event.respondWith(
    fetch(req, { cache: 'no-store' })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req))
  );
});

// Handle messages from the app
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data && event.data.type === 'GET_SW_VERSION') {
    const reply = { type: 'SW_VERSION', version: CACHE_NAME, pushReady: true };
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage(reply);
    } else if (event.source && 'postMessage' in event.source) {
      event.source.postMessage(reply);
    }
    return;
  }

  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, body, tag, url } = event.data;
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      tag: tag || 'message',
      renotify: true,
      silent: false,
      timestamp: Date.now(),
      vibrate: [300, 100, 300, 100, 300],
      data: { url: url || '/mensajes' },
      actions: [{ action: 'open', title: 'Abrir' }],
    });
  }
});

// Read existing device keys only: never generate or upload keys in a worker.
async function readPushKey(userId) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('todocerca-messaging-keys', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('keys');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('keys', 'readonly');
      const request = tx.objectStore('keys').get(userId);
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}

async function pushMessageBody(payload) {
  const fallback = payload.body;
  try {
    if (!payload.encryptedMessage?.startsWith('TC-E2EE-1:') || !payload.senderId || !payload.receiverId) return fallback;
    const device = await readPushKey(payload.receiverId);
    if (!device?.privateKey) return fallback;
    const encrypted = JSON.parse(payload.encryptedMessage.slice('TC-E2EE-1:'.length));
    const wrapped = encrypted.envelopes?.[device.id];
    if (!wrapped) return fallback;
    const decode = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const raw = await crypto.subtle.decrypt('RSA-OAEP', device.privateKey, decode(wrapped));
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    const plaintext = await crypto.subtle.decrypt({
      name: 'AES-GCM', iv: decode(encrypted.iv),
      additionalData: new TextEncoder().encode(`${payload.senderId}:${payload.receiverId}`),
    }, key, decode(encrypted.ciphertext));
    return new TextDecoder().decode(plaintext).slice(0, 500) || fallback;
  } catch { return fallback; }
}

async function presentPushNotification(payload) {
  const body = await pushMessageBody(payload);
  try {
    await self.registration.showNotification(payload.title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: payload.tag,
      renotify: true,
      silent: false,
      timestamp: Date.now(),
      vibrate: [300, 100, 300, 100, 300],
      data: { url: payload.url },
      actions: [{ action: 'open', title: 'Abrir' }],
    });
  } catch {
    // Some Android versions reject one of the richer options. Retry once with
    // the smallest visible notification; the same tag prevents duplicates.
    await self.registration.showNotification(payload.title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: payload.tag,
      data: { url: payload.url },
    });
  }
}

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Nuevo mensaje en TodoCerca',
    body: 'Toca para abrir tus mensajes en TodoCerca.',
    url: '/mensajes',
    tag: 'todocerca-msg',
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: parsed.title || payload.title,
          body: parsed.body || payload.body,
          url: parsed.url || payload.url,
          tag: parsed.tag || payload.tag,
          encryptedMessage: parsed.encryptedMessage,
          senderId: parsed.senderId,
          receiverId: parsed.receiverId,
        };
      }
    }
  } catch {
    // Fallback to default notification payload
  }

  event.waitUntil((async () => {
    let shown = false;
    try {
      await presentPushNotification(payload);
      shown = true;
    } catch {
      // The open app turns this into a concrete test error instead of claiming
      // that a notification was displayed when Android rejected it.
    }
    const windowClients = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windowClients) {
      client.postMessage({
        type: shown ? 'PUSH_RECEIVED' : 'PUSH_FAILED',
        title: payload.title,
        tag: payload.tag,
        at: Date.now(),
      });
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/mensajes';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          if ('navigate' in client && !client.url.includes(targetUrl)) {
            return client.navigate(targetUrl).then((navigated) => (navigated ? navigated.focus() : client.focus()));
          }
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
