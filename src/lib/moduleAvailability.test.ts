import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { isModulePaused, isProfileSectionAvailable } from './moduleAvailability';

test('QaRd financiera queda pausada incluso mediante enlaces directos', () => {
  for (const path of ['/qard', '/qard/recargar', '/qard/cobrar', '/saldo/', '/wallet/familiar', '/panel/qard-maestra']) assert.equal(isModulePaused(path), true, path);
});

test('Marketplace, sus vitrinas y la gestión de productos ya están disponibles', () => {
  for (const path of ['/search', '/mis-productos', '/gestion-pedidos', '/proveedor/123', '/123', '/registro-proveedor']) assert.equal(isModulePaused(path), false, path);
  assert.equal(isModulePaused('/search', '?category=productos'), false);
  assert.equal(isModulePaused('/search', '?category=rutas'), false);
});

test('asistencia no financiera y transporte permanecen operativos', () => {
  for (const path of ['/asistencia', '/terminal-asistencia', '/gafete-qr/123', '/terminal-chofer', '/mis-rutas', '/panel-concesionario/urbano', '/tracking-gps', '/wallet/qr-boletos']) assert.equal(isModulePaused(path), false, path);
});

test('el panel activa Marketplace sin reactivar finanzas, Fletes ni eventos', () => {
  for (const section of ['perfil', 'tracking', 'rutas_privadas', 'productos', 'apartados', 'citas', 'horarios']) assert.equal(isProfileSectionAvailable(section), true);
  for (const section of ['devoluciones', 'fletes', 'eventos', 'empresa', 'terminales', 'suscripcion']) assert.equal(isProfileSectionAvailable(section), false);
});

test('seguridad y derechos de cuenta no se desactivan', () => {
  for (const path of ['/auth', '/rescate', '/privacidad', '/eliminar-cuenta', '/reset-password']) assert.equal(isModulePaused(path), false);
});
