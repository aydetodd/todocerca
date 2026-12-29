import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';

export const READER_COOKIE = '__Host-todocerca-reader-v1';
export const hashToken = (value: string) => createHash('sha256').update(value).digest('hex');
export const newToken = () => randomBytes(32).toString('hex');
export function hashPassword(password: string) {
  if (password.length < 8 || password.length > 128) throw new Error('Usa una contraseña de 8 a 128 caracteres.');
  const salt = randomBytes(16).toString('hex');
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
export function verifyPassword(password: string, stored: string) {
  const [algorithm, salt, key] = stored.split(':');
  if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/.test(salt ?? '') || !/^[a-f0-9]{128}$/.test(key ?? '') || password.length > 128) return false;
  const computed = scryptSync(password, salt, 64);
  return timingSafeEqual(computed, Buffer.from(key, 'hex'));
}
export function allowedReaderOrigin(origin: string) {
  if (['https://todocerca.mx', 'https://www.todocerca.mx', 'https://todocerca.lovable.app', 'http://localhost:8080'].includes(origin)) return true;
  return /^https:\/\/(?:id-preview--|preview--)85760625-b6da-43c8-90e2-846dd01fbbe3\.lovable\.app$/.test(origin);
}
export function readerCookie(token: string, clear = false) {
  // __Host cookies must have Path=/ and no Domain. Partitioning supports embedded previews.
  return `${READER_COOKIE}=${clear ? '' : token}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${clear ? 0 : 43200}`;
}
export function readReaderCookie(header: string | null) {
  const value = (header ?? '').split(';').map(part => part.trim()).find(part => part.startsWith(`${READER_COOKIE}=`))?.slice(READER_COOKIE.length + 1);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}