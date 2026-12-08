import { attendancePricing } from '../../supabase/functions/_shared/attendancePricing';
export { attendancePricing, ATTENDANCE_BASE_PRICE_MXN } from '../../supabase/functions/_shared/attendancePricing';
export function attendancePurchaseTotal(quantity: number, now: number = Date.now()) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 89000) throw new Error('Elige entre 1 y 89,000 espacios.');
  return quantity * attendancePricing(now).unitPrice;
}