import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { encryptMessage, generateMessagingKey } from './messagingCrypto';

function worker(device?: { id: string; privateKey: CryptoKey }) {
  const handlers: Record<string, (event: any) => void> = {};
  const notifications: { title: string; options: any }[] = [];
  const db = {
    close() {},
    transaction() {
      const tx: any = { objectStore: () => ({ get: (userId: string) => {
        const request = { result: userId === 'receiver' ? device : undefined };
        queueMicrotask(() => tx.oncomplete());
        return request;
      } }) };
      return tx;
    },
  };
  const context = createContext({
    crypto, TextEncoder, TextDecoder, Uint8Array, atob, Date,
    indexedDB: { open: () => {
      const request: any = { result: db };
      queueMicrotask(() => request.onsuccess());
      return request;
    } },
    self: { addEventListener: (name: string, cb: any) => { handlers[name] = cb; },
      registration: { showNotification: async (title: string, options: any) => { notifications.push({ title, options }); } } },
    clients: { matchAll: async () => [] },
  });
  runInContext(readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8'), context);
  return { context, notifications, handlers };
}

test('push descifra solo en el dispositivo receptor y muestra un aviso audible', async () => {
  const pair = await generateMessagingKey();
  const publicKey = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const encryptedMessage = await encryptMessage('Hola Martín', [{ id: 'device', publicKey }], 'sender:receiver');
  assert.ok(!encryptedMessage.includes('Hola Martín'));
  const w = worker({ id: 'device', privateKey: pair.privateKey });
  let completion: Promise<unknown> = Promise.resolve();
  w.handlers.push({ data: { json: () => ({ title: 'Beto:', body: 'fallback', encryptedMessage, senderId: 'sender', receiverId: 'receiver' }) },
    waitUntil: (promise: Promise<unknown>) => { completion = promise; } });
  await completion;
  assert.equal(w.notifications.length, 1);
  assert.equal(w.notifications[0].options.body, 'Hola Martín');
  assert.equal(w.notifications[0].options.requireInteraction, undefined);
  assert.equal(w.notifications[0].options.silent, false);
});

test('Android reintenta con opciones mínimas si el aviso completo es rechazado', async () => {
  const w = worker();
  const attempts: any[] = [];
  w.context.self.registration.showNotification = async (_title: string, options: any) => {
    attempts.push(options);
    if (attempts.length === 1) throw new Error('Opción no aceptada');
  };
  let completion: Promise<unknown> = Promise.resolve();
  w.handlers.push({ data: { json: () => ({ title: 'Beto:', body: 'Mensaje visible', tag: 'mensaje-1' }) },
    waitUntil: (promise: Promise<unknown>) => { completion = promise; } });
  await completion;
  assert.equal(attempts.length, 2);
  assert.equal(attempts[1].body, 'Mensaje visible');
  assert.equal(attempts[1].tag, 'mensaje-1');
  assert.equal(attempts[1].actions, undefined);
  assert.equal(attempts[1].vibrate, undefined);
});

test('sin llave propia o con destinatario alterado el push no revela el texto', async () => {
  const pair = await generateMessagingKey();
  const publicKey = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const encryptedMessage = await encryptMessage('Privado', [{ id: 'device', publicKey }], 'sender:receiver');
  for (const device of [undefined, { id: 'device', privateKey: pair.privateKey }]) {
    const w = worker(device);
    w.context.payload = { body: 'fallback', encryptedMessage, senderId: device ? 'altered' : 'sender', receiverId: 'receiver' };
    assert.equal(await runInContext('pushMessageBody(payload)', w.context), 'fallback');
  }
});