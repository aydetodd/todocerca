import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { generateMessagingKey, encryptMessage, decryptMessage, ENCRYPTED_MESSAGE_PREFIX } from './messagingCrypto';
test('solo emisor y destinatario descifran la conversación', async () => {
  const sender = await generateMessagingKey(), receiver = await generateMessagingKey(), outsider = await generateMessagingKey();
  const encrypted = await encryptMessage('Entrada confirmada a las 08:00', [
    { id: 'sender', publicKey: await crypto.subtle.exportKey('jwk', sender.publicKey) },
    { id: 'receiver', publicKey: await crypto.subtle.exportKey('jwk', receiver.publicKey) },
  ], 'sender:receiver');
  assert.ok(encrypted.startsWith(ENCRYPTED_MESSAGE_PREFIX));
  assert.ok(!encrypted.includes('Entrada confirmada'));
  assert.equal(await decryptMessage(encrypted, 'sender', sender.privateKey, 'sender:receiver'), 'Entrada confirmada a las 08:00');
  assert.equal(await decryptMessage(encrypted, 'receiver', receiver.privateKey, 'sender:receiver'), 'Entrada confirmada a las 08:00');
  await assert.rejects(decryptMessage(encrypted, 'outsider', outsider.privateKey, 'sender:receiver'));
  await assert.rejects(decryptMessage(encrypted, 'receiver', outsider.privateKey, 'sender:receiver'));
  await assert.rejects(decryptMessage(encrypted, 'receiver', receiver.privateKey, 'other:receiver'));
  await assert.rejects(crypto.subtle.exportKey('jwk', receiver.privateKey));
});
test('cada mensaje usa cifrado aleatorio y rechaza modificaciones', async () => {
  const key = await generateMessagingKey();
  const recipients = [{ id: 'receiver', publicKey: await crypto.subtle.exportKey('jwk', key.publicKey) }];
  const first = await encryptMessage('Descanso', recipients, 'sender:receiver');
  assert.notEqual(first, await encryptMessage('Descanso', recipients, 'sender:receiver'));
  const payload = JSON.parse(first.slice(ENCRYPTED_MESSAGE_PREFIX.length));
  const bytes = Uint8Array.from(atob(payload.ciphertext), c => c.charCodeAt(0));
  bytes[0] ^= 1;
  payload.ciphertext = btoa(String.fromCharCode(...bytes));
  await assert.rejects(decryptMessage(ENCRYPTED_MESSAGE_PREFIX + JSON.stringify(payload), 'receiver', key.privateKey, 'sender:receiver'));
});
test('sin claves del destinatario no se permite enviar', async () => { await assert.rejects(encryptMessage('Aviso', [], 'a:b')); });