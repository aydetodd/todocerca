import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readerActivationError, readerFailure } from './attendanceReader';
import { allowedReaderOrigin, hashPassword, hashToken, newToken, readReaderCookie, readerCookie, verifyPassword } from '../../supabase/functions/attendance-reader/security';

test('la invitación exige código completo y contraseña propia coincidente', () => {
  const code = newToken();
  assert.equal(readerActivationError(code, 'terminal-propia', 'terminal-propia'), '');
  assert.notEqual(readerActivationError('1234', 'terminal-propia', 'terminal-propia'), '');
  assert.notEqual(readerActivationError(code, 'corta', 'corta'), '');
  assert.notEqual(readerActivationError(code, 'terminal-propia', 'otra-clave'), '');
});
test('cada contraseña tiene sal propia y rechaza una contraseña distinta', () => {
  const hash = hashPassword('terminal-propia');
  assert.equal(verifyPassword('terminal-propia', hash), true);
  assert.equal(verifyPassword('clave-ajena', hash), false);
  assert.notEqual(hashPassword('terminal-propia'), hash);
  assert.throws(() => hashPassword('corta'));
});
test('la sesión es opaca, protegida y no admite un identificador como credencial', () => {
  const token = newToken();
  assert.equal(token.length, 64); assert.notEqual(newToken(), token);
  assert.equal(hashToken(token).length, 64); assert.notEqual(hashToken(token), token);
  assert.equal(readReaderCookie(readerCookie(token)), token);
  assert.equal(readReaderCookie('__Host-todocerca-reader-v1=1234'), null);
  assert.match(readerCookie(token), /HttpOnly; Secure; SameSite=None; Partitioned/);
  assert.match(readerCookie('', true), /Max-Age=0/);
});
test('solo los dominios oficiales y la vista de este proyecto aceptan sesiones', () => {
  assert.equal(allowedReaderOrigin('https://todocerca.mx'), true);
  assert.equal(allowedReaderOrigin('http://localhost:8080'), true);
  assert.equal(allowedReaderOrigin('https://id-preview--85760625-b6da-43c8-90e2-846dd01fbbe3.lovable.app'), true);
  assert.equal(allowedReaderOrigin('https://todocerca.mx.ejemplo.org'), false);
  assert.equal(allowedReaderOrigin('https://otro-proyecto.lovable.app'), false);
});
test('una confirmación incierta conserva el reintento y una revocación lo detiene', () => {
  assert.equal(readerFailure({ error: 'Sin confirmación' }, 503).code, undefined);
  assert.equal(readerFailure({ error: 'Acceso revocado', code: '42501' }, 401).code, '42501');
});