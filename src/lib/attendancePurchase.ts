export const ATTENDANCE_SLOT_PRICE_MXN = 75;
export function attendancePurchaseTotal(quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 89000) throw new Error('Elige entre 1 y 89,000 espacios.');
  return quantity * ATTENDANCE_SLOT_PRICE_MXN;
}