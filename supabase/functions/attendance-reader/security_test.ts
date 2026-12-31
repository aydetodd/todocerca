import { assert, assertEquals, assertNotEquals, assertThrows } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { allowedReaderOrigin, hashPassword, hashToken, newToken, readReaderCookie, readerCookie, verifyPassword } from './security.ts';

Deno.test('la terminal verifica contraseña propia en el entorno del servidor', () => {
  const password = 'contraseña-ficticia-prueba';
  const stored = hashPassword(password);
  assert(verifyPassword(password, stored));
  assertEquals(verifyPassword('contraseña-ajena-prueba', stored), false);
  assertNotEquals(hashPassword(password), stored);
  assertThrows(() => hashPassword('corta'));
});
Deno.test('la sesión es opaca, protegida y solo se admite desde TodoCerca', () => {
  const token = newToken();
  assertEquals(token.length, 64);
  assertNotEquals(token, hashToken(token));
  assertEquals(readReaderCookie(readerCookie(token)), token);
  assert(readerCookie(token).includes('HttpOnly; Secure; SameSite=None; Partitioned'));
  assert(allowedReaderOrigin('https://todocerca.mx'));
  assertEquals(allowedReaderOrigin('https://todocerca.mx.ejemplo.org'), false);
});