export const ATTENDANCE_PRICE_ID = 'price_1UkH3HGyH05pxWZzzDdd9Myt';
export const ATTENDANCE_TEST_COUPON = 'qard_attendance_test_100';
export const ATTENDANCE_PRODUCT_ID = 'prod_VlogsmAHEU2n9q';

export function verifyAttendanceAmount(input: { quantity: number; subtotal: number | null; total: number | null; discount: number; lineSubtotal: number; lineTotal: number; couponId?: string; percentOff?: number | null; productEligible?: boolean }) {
  const gross = input.quantity * 7500;
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 89000 || input.subtotal !== gross || input.lineSubtotal !== gross) throw new Error('La cantidad o el subtotal no coincide.');
  if (input.total === gross && input.lineTotal === gross && input.discount === 0) return gross;
  if (input.total === 0 && input.lineTotal === 0 && input.discount === gross && input.couponId === ATTENDANCE_TEST_COUPON && input.percentOff === 100 && input.productEligible === true) return 0;
  throw new Error('El descuento del pago no corresponde al código de pruebas autorizado.');
}