export const ATTENDANCE_BASE_PRICE_MXN = 150;
export const ATTENDANCE_PROMO_PRICE_MXN = 75;
export const ATTENDANCE_PROMO_START = Date.parse('2026-12-08T00:00:00-07:00');
export const ATTENDANCE_PROMO_END = Date.parse('2027-01-01T00:00:00-07:00');

export function attendancePricing(now: number = Date.now()) {
  const promotional = now >= ATTENDANCE_PROMO_START && now < ATTENDANCE_PROMO_END;
  return { promotional, unitPrice: promotional ? ATTENDANCE_PROMO_PRICE_MXN : ATTENDANCE_BASE_PRICE_MXN };
}