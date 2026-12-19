export type AttendanceTestKind = 'events' | 'employees' | 'presence' | 'configuration' | 'all';
export type AttendanceTestStatus = { test_mode: boolean; test_epoch: number; employees: { id: string; name: string }[]; shifts: { id: string; name: string }[]; days: string[]; events: number; presence: number };
export type AttendanceTestPreview = { token: string; counts: Record<string, number> };
export const TEST_COUNT_LABELS: Record<string, string> = { events: 'Checadas QR', employees: 'Empleados', presence: 'Verificaciones', shifts: 'Turnos', calendar: 'Días personalizados', time_bank: 'Registros del Banco de Tiempo', anomalies: 'Alertas de ráfaga', members: 'Invitaciones y terminales' };
export type AttendanceCleanupChoice = AttendanceTestKind | 'global';
export const COMPANY_RESET_OPERATION = 'reset_company';
export function companyResetPayload(testMode: boolean, token: string | null | undefined) {
  if (!testMode) throw new Error('Los datos reales están protegidos. No se pueden borrar.');
  if (!token) throw new Error('Revisa las cantidades antes de borrar.');
  return { token, confirmed: true };
}
export function testCleanupPayload(kind: AttendanceTestKind, employees: string[], shifts: string[], days: string[]) {
  if (kind === 'employees' && employees.length === 0) throw new Error('Selecciona al menos un empleado de prueba.');
  if (kind === 'configuration' && shifts.length + days.length === 0) throw new Error('Selecciona un turno o un día personalizado de prueba.');
  return { kind, employee_ids: kind === 'employees' ? employees : [], shift_ids: kind === 'configuration' ? shifts : [], days: kind === 'configuration' ? days : [] };
}
export function canFinalizeTests(mode: boolean, confirmed: boolean, marks: number, retain: boolean) {
  return mode && confirmed && (marks === 0 || retain);
}
