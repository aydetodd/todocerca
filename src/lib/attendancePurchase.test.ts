import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { attendancePurchaseTotal, attendancePricing } from './attendancePurchase';
import { employeeSchema } from './attendance';
const offerDate = Date.parse('2026-12-08T12:51:00-07:00');
test('88 QaRd cuestan exactamente 6600 pesos durante la oferta', () => assert.equal(attendancePurchaseTotal(88, offerDate), 6600));
test('la oferta inicia el 8 diciembre 2026 a medianoche de Hermosillo', () => { assert.equal(attendancePurchaseTotal(1, Date.parse('2026-12-08T00:00:00-07:00')), 75); assert.equal(attendancePurchaseTotal(1, Date.parse('2026-12-07T23:59:59-07:00')), 150); });
test('el 31 diciembre completo conserva el 50% de descuento', () => assert.equal(attendancePurchaseTotal(1, Date.parse('2026-12-31T23:59:59.999-07:00')), 75));
test('el 1 enero 2027 vuelve automáticamente a 150 pesos', () => { assert.equal(attendancePurchaseTotal(1, Date.parse('2027-01-01T00:00:00-07:00')), 150); assert.equal(attendancePurchaseTotal(88, Date.parse('2027-01-01T00:00:00-07:00')), 13200); });
test('el precio ofrecido es exactamente la mitad de 150', () => assert.equal(attendancePricing(offerDate).unitPrice, 150 * 0.5));
test('no admite cantidades fraccionarias o vacías', () => { for (const value of [0, -1, 1.5, NaN, 89001]) assert.throws(() => attendancePurchaseTotal(value)); });
test('alta exige nombre RFC departamento y puesto antes de activar', () => {
  const complete = { name: 'Empleado prueba', rfc: 'AAAA010101AAA', department: 'Empaque', position: 'Operador', shift_id: '', personal_number: '' };
  assert.equal(employeeSchema.safeParse(complete).success, true);
  for (const key of ['name', 'rfc', 'department', 'position']) assert.equal(employeeSchema.safeParse({ ...complete, [key]: '' }).success, false);
});