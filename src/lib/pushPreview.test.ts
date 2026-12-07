import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  buildPushEncryptedMessage,
  ENCRYPTED_MESSAGE_PREFIX,
  MAX_PUSH_PREVIEW_BYTES,
} from '../../supabase/functions/web-push/pushPreview';

function encryptedWithSevenEnvelopes() {
  return ENCRYPTED_MESSAGE_PREFIX + JSON.stringify({
    iv: 'aXY',
    ciphertext: 'Y2lwaGVydGV4dA',
    envelopes: Object.fromEntries(
      Array.from({ length: 7 }, (_, index) => [`key-${index + 1}`, 'x'.repeat(512)]),
    ),
  });
}

test('el aviso conserva solo las llaves del receptor cuando el mensaje completo excede el límite', () => {
  const message = encryptedWithSevenEnvelopes();
  assert.ok(new TextEncoder().encode(message).byteLength > MAX_PUSH_PREVIEW_BYTES);

  const preview = buildPushEncryptedMessage(message, ['key-1', 'key-2', 'key-3', 'key-4']);
  assert.ok(preview);
  assert.ok(new TextEncoder().encode(preview).byteLength <= MAX_PUSH_PREVIEW_BYTES);

  const payload = JSON.parse(preview.slice(ENCRYPTED_MESSAGE_PREFIX.length));
  assert.deepEqual(Object.keys(payload.envelopes), ['key-1', 'key-2', 'key-3', 'key-4']);
  assert.equal(payload.iv, 'aXY');
  assert.equal(payload.ciphertext, 'Y2lwaGVydGV4dA');
  assert.equal(payload.envelopes['key-5'], undefined);
});

test('un aviso sin sobre del receptor o demasiado grande mantiene el texto genérico', () => {
  const message = encryptedWithSevenEnvelopes();
  assert.equal(buildPushEncryptedMessage(message, ['otra-llave']), null);
  assert.equal(buildPushEncryptedMessage(message, ['key-1', 'key-2', 'key-3', 'key-4', 'key-5', 'key-6']), null);
  assert.equal(buildPushEncryptedMessage('texto anterior sin cifrar', ['key-1']), null);
});
