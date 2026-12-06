export const ENCRYPTED_MESSAGE_PREFIX = 'TC-E2EE-1:';
const encode = (value: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(value)));
const decode = (value: string): ArrayBuffer => Uint8Array.from(atob(value), c => c.charCodeAt(0)).buffer;
export async function generateMessagingKey() {
  return crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, false, ['encrypt', 'decrypt']);
}
export async function encryptMessage(text: string, recipients: { id: string; publicKey: JsonWebKey }[], context: string) {
  if (!recipients.length) throw new Error('Faltan las claves del destinatario.');
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const raw = await crypto.subtle.exportKey('raw', key);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(context) }, key, new TextEncoder().encode(text));
  const envelopes: Record<string, string> = {};
  for (const recipient of recipients) {
    const publicKey = await crypto.subtle.importKey('jwk', recipient.publicKey, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
    envelopes[recipient.id] = encode(await crypto.subtle.encrypt('RSA-OAEP', publicKey, raw));
  }
  return ENCRYPTED_MESSAGE_PREFIX + JSON.stringify({ iv: encode(iv), ciphertext: encode(ciphertext), envelopes });
}
export async function decryptMessage(value: string, keyId: string, privateKey: CryptoKey, context: string) {
  if (!value.startsWith(ENCRYPTED_MESSAGE_PREFIX)) return value;
  const payload = JSON.parse(value.slice(ENCRYPTED_MESSAGE_PREFIX.length));
  const envelope = payload.envelopes?.[keyId];
  if (!envelope) throw new Error('Este mensaje está cifrado para otro dispositivo.');
  const raw = await crypto.subtle.decrypt('RSA-OAEP', privateKey, decode(envelope));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(payload.iv), additionalData: new TextEncoder().encode(context) }, key, decode(payload.ciphertext));
  return new TextDecoder().decode(plaintext);
}