import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { isModulePaused, isProfileSectionAvailable } from './moduleAvailability';
test('QaRd financiera queda pausada incluso mediante enlaces directos', () => {
  for (const path of ['/qard', '/qard/recargar', '/qard/cobrar', '/saldo/', '/wallet/familiar', '/panel/qard-maestra']) assert.equal(isModulePaused(path), true, path);
});
test('productos y servicios no se abren por buscador o enlaces antiguos', () => {
  for (const path of ['/search', '/mis-productos', '/gestion-pedidos', '/proveedor/123', '/123']) assert.equal(isModulePaused(path), true, path);
  assert.equal(isModulePaused('/search', '?category=productos'), true);
  assert.equal(isModulePaused('/search', '?category=rutas'), false);
});
test('asistencia no financiera y transporte permanecen operativos', () => {
  for (const path of ['/asistencia', '/terminal-asistencia', '/gafete-qr/123', '/terminal-chofer', '/mis-rutas', '/panel-concesionario/urbano', '/tracking-gps', '/wallet/qr-boletos']) assert.equal(isModulePaused(path), false, path);
});
test('panel solo activa perfil, GPS y concesionarios', () => {
  for (const section of ['perfil', 'tracking', 'rutas_privadas']) assert.equal(isProfileSectionAvailable(section), true);
  for (const section of ['devoluciones', 'productos', 'fletes', 'eventos', 'empresa', 'terminales', 'suscripcion', 'citas', 'apartados', 'horarios']) assert.equal(isProfileSectionAvailable(section), false);
});
test('seguridad y derechos de cuenta no se desactivan', () => {
  for (const path of ['/auth', '/rescate', '/privacidad', '/eliminar-cuenta', '/reset-password']) assert.equal(isModulePaused(path), false);
});
