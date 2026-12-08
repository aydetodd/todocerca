import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { verifyAttendanceAmount, ATTENDANCE_TEST_COUPON } from './payment';

const full = { quantity: 88, subtotal: 660000, total: 660000, discount: 0, lineSubtotal: 660000, lineTotal: 660000 };
const free = { ...full, total: 0, lineTotal: 0, discount: 660000, couponId: ATTENDANCE_TEST_COUPON, percentOff: 100, productEligible: true };
test('88 espacios con descuento de 100% cuestan cero y conservan subtotal de 6600 pesos', () => assert.equal(verifyAttendanceAmount(free), 0));
test('sin descuento los 88 espacios siguen costando 6600 pesos', () => assert.equal(verifyAttendanceAmount(full), 660000));
test('un total cero sin el cupón autorizado no acredita espacios', () => { assert.throws(() => verifyAttendanceAmount({ ...free, couponId: 'otro' })); assert.throws(() => verifyAttendanceAmount({ ...free, productEligible: false })); });
test('descuento y subtotal deben corresponder a la cantidad comprada', () => { assert.throws(() => verifyAttendanceAmount({ ...free, quantity: 89 })); assert.throws(() => verifyAttendanceAmount({ ...free, discount: 7500 })); });