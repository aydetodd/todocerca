import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { attendancePurchaseTotal } from './attendancePurchase';
import { employeeSchema } from './attendance';
test('88 QaRd cuestan exactamente 6600 pesos en un pago', () => assert.equal(attendancePurchaseTotal(88), 6600));
test('una QaRd cuesta 75 pesos', () => assert.equal(attendancePurchaseTotal(1), 75));
test('no admite cantidades fraccionarias o vacías', () => { for (const value of [0, -1, 1.5, NaN, 89001]) assert.throws(() => attendancePurchaseTotal(value)); });
test('alta exige nombre RFC departamento y puesto antes de activar', () => {
  const complete = { name: 'Empleado prueba', rfc: 'AAAA010101AAA', department: 'Empaque', position: 'Operador', shift_id: '', personal_number: '' };
  assert.equal(employeeSchema.safeParse(complete).success, true);
  for (const key of ['name', 'rfc', 'department', 'position']) assert.equal(employeeSchema.safeParse({ ...complete, [key]: '' }).success, false);
});