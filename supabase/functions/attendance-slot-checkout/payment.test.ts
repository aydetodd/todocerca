import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { verifyAttendanceAmount, ATTENDANCE_TEST_COUPON, ATTENDANCE_PRICE_ID, ATTENDANCE_PROMO_PRICE_ID, attendanceCheckoutPrice, attendanceCheckoutExpiry } from './payment';

const full = { quantity: 88, priceId: ATTENDANCE_PROMO_PRICE_ID, created: Date.parse('2026-12-08T12:51:00-07:00') / 1000, subtotal: 660000, total: 660000, discount: 0, lineSubtotal: 660000, lineTotal: 660000 };
const free = { ...full, total: 0, lineTotal: 0, discount: 660000, couponId: ATTENDANCE_TEST_COUPON, percentOff: 100, productEligible: true };
test('88 espacios con descuento de 100% cuestan cero y conservan subtotal de 6600 pesos', () => assert.equal(verifyAttendanceAmount(free), 0));
test('sin descuento los 88 espacios siguen costando 6600 pesos', () => assert.equal(verifyAttendanceAmount(full), 660000));
test('un total cero sin el cupón autorizado no acredita espacios', () => { assert.throws(() => verifyAttendanceAmount({ ...free, couponId: 'otro' })); assert.throws(() => verifyAttendanceAmount({ ...free, productEligible: false })); });
test('descuento y subtotal deben corresponder a la cantidad comprada', () => { assert.throws(() => verifyAttendanceAmount({ ...free, quantity: 89 })); assert.throws(() => verifyAttendanceAmount({ ...free, discount: 7500 })); });
const january = Date.parse('2027-01-01T00:00:00-07:00');
test('Stripe selecciona precio normal de 150 a partir del 1 enero', () => assert.deepEqual(attendanceCheckoutPrice(january), { promotional: false, unitPrice: 150, priceId: ATTENDANCE_PRICE_ID }));
test('Stripe selecciona 75 el último segundo del 31 diciembre en Hermosillo', () => assert.equal(attendanceCheckoutPrice(january - 1000).priceId, ATTENDANCE_PROMO_PRICE_ID));
test('88 espacios en enero acreditan 13200 pesos, no 6600', () => {
  const normal = { ...full, created: january / 1000, priceId: ATTENDANCE_PRICE_ID, subtotal: 1320000, total: 1320000, lineSubtotal: 1320000, lineTotal: 1320000 };
  assert.equal(verifyAttendanceAmount(normal), 1320000);
  assert.throws(() => verifyAttendanceAmount({ ...normal, total: 660000, lineTotal: 660000 }));
});
test('un precio promocional iniciado después de la fecha límite es rechazado', () => assert.throws(() => verifyAttendanceAmount({ ...full, created: january / 1000 })));
test('compras antiguas de 75 siguen siendo válidas', () => assert.equal(verifyAttendanceAmount({ ...full, created: Date.parse('2026-12-07T12:00:00-07:00') / 1000 }), 660000));
test('código de pruebas conserva descuento de 100% sobre el precio normal', () => assert.equal(verifyAttendanceAmount({ ...free, priceId: ATTENDANCE_PRICE_ID, created: january / 1000, subtotal: 1320000, lineSubtotal: 1320000, discount: 1320000 }), 0));
test('una compra iniciada antes del cierre conserva el precio al verificarse después', () => assert.equal(verifyAttendanceAmount({ ...full, created: (january - 1000) / 1000 }), 660000));
test('las sesiones duran 31 minutos y no quedan abiertas indefinidamente', () => assert.equal(attendanceCheckoutExpiry(january - 60000), (january - 60000) / 1000 + 1860));