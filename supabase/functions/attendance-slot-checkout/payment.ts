import { attendancePricing, ATTENDANCE_PROMO_START, ATTENDANCE_PROMO_END } from '../_shared/attendancePricing.ts';
export const ATTENDANCE_PRICE_ID = 'price_1UkURqGyH05pxWZzhHayRBUb';
export const ATTENDANCE_PROMO_PRICE_ID = 'price_1UkH3HGyH05pxWZzzDdd9Myt';
export const ATTENDANCE_TEST_COUPON = 'qard_attendance_test_100';
export const ATTENDANCE_PRODUCT_ID = 'prod_VlogsmAHEU2n9q';

export function attendanceCheckoutPrice(now: number = Date.now()) {
  const pricing = attendancePricing(now);
  return { ...pricing, priceId: pricing.promotional ? ATTENDANCE_PROMO_PRICE_ID : ATTENDANCE_PRICE_ID };
}

export function attendanceCheckoutExpiry(now: number = Date.now()) {
  // Stripe requires 30 minutes from receipt; allow one minute for network transit.
  // Honor purchases initiated in the final 31 minutes, never new ones after the deadline.
  return Math.floor((attendancePricing(now).promotional && ATTENDANCE_PROMO_END - now >= 1860000 ? Math.min(now + 1860000, ATTENDANCE_PROMO_END) : now + 1860000) / 1000);
}

export function verifyAttendanceAmount(input: { quantity: number; priceId: string; created: number; subtotal: number | null; total: number | null; discount: number; lineSubtotal: number; lineTotal: number; couponId?: string; percentOff?: number | null; productEligible?: boolean }) {
  if (!Number.isFinite(input.created) || input.created <= 0) throw new Error('Fecha de compra inválida.');
  const legacy = input.priceId === ATTENDANCE_PROMO_PRICE_ID && input.created * 1000 < ATTENDANCE_PROMO_START;
  const pricing = attendanceCheckoutPrice(input.created * 1000);
  if (!legacy && input.priceId !== pricing.priceId) throw new Error('El precio no corresponde a la fecha de compra.');
  const gross = input.quantity * (legacy ? 7500 : pricing.unitPrice * 100);
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 89000 || input.subtotal !== gross || input.lineSubtotal !== gross) throw new Error('La cantidad o el subtotal no coincide.');
  if (input.total === gross && input.lineTotal === gross && input.discount === 0) return gross;
  if (input.total === 0 && input.lineTotal === 0 && input.discount === gross && input.couponId === ATTENDANCE_TEST_COUPON && input.percentOff === 100 && input.productEligible === true) return 0;
  throw new Error('El descuento del pago no corresponde al código de pruebas autorizado.');
}