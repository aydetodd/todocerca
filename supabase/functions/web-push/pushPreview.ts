export const ENCRYPTED_MESSAGE_PREFIX = 'TC-E2EE-1:';
export const MAX_PUSH_PREVIEW_BYTES = 2800;

type EncryptedMessage = {
  iv: string;
  ciphertext: string;
  envelopes: Record<string, string>;
};

/**
 * Keeps the ciphertext and authentication data intact, but removes envelopes
 * for other accounts. The push provider still never receives plaintext.
 */
export function buildPushEncryptedMessage(
  message: unknown,
  receiverKeyIds: string[],
  maxBytes = MAX_PUSH_PREVIEW_BYTES,
): string | null {
  if (typeof message !== 'string' || !message.startsWith(ENCRYPTED_MESSAGE_PREFIX)) return null;

  try {
    const parsed = JSON.parse(message.slice(ENCRYPTED_MESSAGE_PREFIX.length)) as EncryptedMessage;
    if (
      typeof parsed.iv !== 'string' ||
      typeof parsed.ciphertext !== 'string' ||
      !parsed.envelopes ||
      typeof parsed.envelopes !== 'object'
    ) return null;

    const allowed = new Set(receiverKeyIds);
    const envelopes = Object.fromEntries(
      Object.entries(parsed.envelopes).filter(([keyId, value]) => allowed.has(keyId) && typeof value === 'string'),
    );
    if (Object.keys(envelopes).length === 0) return null;

    const encryptedMessage = ENCRYPTED_MESSAGE_PREFIX + JSON.stringify({
      iv: parsed.iv,
      ciphertext: parsed.ciphertext,
      envelopes,
    });
    return new TextEncoder().encode(encryptedMessage).byteLength <= maxBytes ? encryptedMessage : null;
  } catch {
    return null;
  }
}
