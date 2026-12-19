import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { canFinalizeTests, companyResetPayload, testCleanupPayload } from './attendanceTests';
test('borrar solo QR no selecciona empleados ni configuración', () => {
  assert.deepEqual(testCleanupPayload('events', ['employee'], ['shift'], ['2026-12-11']), { kind: 'events', employee_ids: [], shift_ids: [], days: [] });
});
test('empleados exige selección explícita sin borrar turnos', () => {
  assert.throws(() => testCleanupPayload('employees', [], [], []));
  assert.deepEqual(testCleanupPayload('employees', ['one'], ['shift'], []), { kind: 'employees', employee_ids: ['one'], shift_ids: [], days: [] });
});
test('configuración exige elegir turnos o días', () => {
  assert.throws(() => testCleanupPayload('configuration', [], [], []));
  assert.deepEqual(testCleanupPayload('configuration', ['one'], ['shift'], ['2026-12-11']), { kind: 'configuration', employee_ids: [], shift_ids: ['shift'], days: ['2026-12-11'] });
});
test('cierre exige confirmar que las checadas restantes serán reales', () => {
  assert.equal(canFinalizeTests(true, true, 20, false), false);
  assert.equal(canFinalizeTests(true, true, 20, true), true);
  assert.equal(canFinalizeTests(true, true, 0, false), true);
  assert.equal(canFinalizeTests(true, false, 0, false), false);
});
test('datos reales no permiten volver a cerrar como pruebas', () => {
  assert.equal(canFinalizeTests(false, true, 0, true), false);
});
test('borrado global solo en pruebas y después de revisar', () => {
  assert.throws(() => companyResetPayload(false, 'token'));
  assert.throws(() => companyResetPayload(true, ''));
  assert.deepEqual(companyResetPayload(true, 'token'), { token: 'token', confirmed: true });
});
