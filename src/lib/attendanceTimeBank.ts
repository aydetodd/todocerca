export type TimeBankPolicy = 'automatic' | 'weekly' | 'manual' | 'strict';
export const TIME_BANK_POLICIES: { value: TimeBankPolicy; label: string }[] = [
  { value: 'automatic', label: 'A · Neteo automático' },
  { value: 'weekly', label: 'B · Banco semanal' },
  { value: 'manual', label: 'C · Neteo manual' },
  { value: 'strict', label: 'D · Sin neteo' },
];
export type TimeBankBalance = {
  employee_id: string; balance_minutes: number; policy: TimeBankPolicy;
  expected_exit: string | null; entry_id: string; workday: string; pending_approval: boolean;
};
export type TimeBankApproval = {
  entry_id: string; employee_id: string; name: string; workday: string;
  delta_minutes: number; expected_exit: string; proposed_exit: string;
};
export function timeBankPolicy(value: unknown): TimeBankPolicy {
  if (value === 'automatic' || value === 'weekly' || value === 'manual' || value === 'strict') return value;
  throw new Error('Elige una política de Banco de Tiempo.');
}
export const formatTimeBalance = (minutes: number | null | undefined) => minutes == null ? 'Sin cálculo' : `${minutes > 0 ? '+' : ''}${minutes} min`;
export const timeBankEntryDelta = (scheduled: string, actual: string) => Math.trunc((Date.parse(scheduled) - Date.parse(actual)) / 60000) || 0;
export const timeBankExitDelta = (scheduled: string, actual: string) => Math.trunc((Date.parse(actual) - Date.parse(scheduled)) / 60000) || 0;
export function timeBankExpectedExit(scheduled: string, balance: number, policy: TimeBankPolicy, approved = false) {
  return new Date(Date.parse(scheduled) - (policy === 'automatic' || policy === 'weekly' || policy === 'manual' && approved ? balance * 60000 : 0)).toISOString();
}
/** Weekly balances never carry across Monday; all timestamps use UTC-7. */
export function timeBankWeekStart(at: string) {
  const local = new Date(Date.parse(at) - 7 * 3600000);
  local.setUTCDate(local.getUTCDate() - (local.getUTCDay() + 6) % 7);
  return local.toISOString().slice(0, 10);
}
export function timeBankWeeklyBalance(marks: { workday: string; delta_minutes: number }[], at: string) {
  const monday = timeBankWeekStart(at);
  const sunday = new Date(Date.parse(`${monday}T00:00:00Z`) + 6 * 86400000).toISOString().slice(0, 10);
  return marks.filter(mark => mark.workday >= monday && mark.workday <= sunday).reduce((total, mark) => total + mark.delta_minutes, 0);
}