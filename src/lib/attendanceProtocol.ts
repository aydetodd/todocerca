import { getHermosilloToday } from '@/lib/utils';

export const DEFAULT_ATTENDANCE_GRACE_MINUTES = 15;
export const ATTENDANCE_MAX_GRACE_MINUTES = 120;
export const DEFAULT_MIN_EXIT_AFTER_ENTRY_MINUTES = 15;
export const MAX_MIN_EXIT_AFTER_ENTRY_MINUTES = 120;
export const WEEKLY_DOUBLE_OVERTIME_LIMIT_MINUTES = 540;
export type AttendanceOvertimePolicy = { weekly_double_overtime_limit_minutes?: number; overtime_double_factor?: number; overtime_triple_factor?: number };
export type AttendanceTimeFencePolicy = { min_exit_after_entry_minutes?: number };
export type AttendanceCompanyPolicy = AttendanceGracePolicy & AttendanceOvertimePolicy & AttendanceTimeFencePolicy;
export type AttendanceGracePolicy = { entry_grace_minutes?: number; break_grace_minutes?: number; return_grace_minutes?: number; exit_grace_minutes?: number };
export type ShiftProtocol = AttendanceGracePolicy & { use_company_grace_policy?: boolean; template_hours?: 8 | 12 | 24 | null; free_rest?: boolean | null; weekly_limit_hours?: number };
export const attendanceGraceMinutes = (value: number | undefined) => value !== undefined && Number.isInteger(value) && value >= 0 && value <= ATTENDANCE_MAX_GRACE_MINUTES ? value : DEFAULT_ATTENDANCE_GRACE_MINUTES;
export const attendanceGracePolicy = (value: AttendanceGracePolicy): Required<AttendanceGracePolicy> => ({ entry_grace_minutes: attendanceGraceMinutes(value.entry_grace_minutes), break_grace_minutes: attendanceGraceMinutes(value.break_grace_minutes), return_grace_minutes: attendanceGraceMinutes(value.return_grace_minutes), exit_grace_minutes: attendanceGraceMinutes(value.exit_grace_minutes) });
export function validateAttendanceGracePolicy(value: AttendanceGracePolicy) {
  for (const [key, minutes] of Object.entries(value)) if (key.endsWith('_grace_minutes') && minutes !== undefined && (!Number.isInteger(minutes) || Number(minutes) < 0 || Number(minutes) > ATTENDANCE_MAX_GRACE_MINUTES)) throw new Error(`Las tolerancias deben ser minutos enteros entre 0 y ${ATTENDANCE_MAX_GRACE_MINUTES}.`);
  return attendanceGracePolicy(value);
}
export function effectiveShiftGracePolicy(shift: AttendanceGracePolicy & { use_company_grace_policy?: boolean }, company?: AttendanceGracePolicy) {
  return attendanceGracePolicy(shift.use_company_grace_policy && company ? company : shift);
}
export const attendanceCompanyPolicy = (value: AttendanceCompanyPolicy): Required<AttendanceCompanyPolicy> => ({
  ...attendanceGracePolicy(value),
  weekly_double_overtime_limit_minutes: value.weekly_double_overtime_limit_minutes !== undefined && Number.isInteger(value.weekly_double_overtime_limit_minutes) && value.weekly_double_overtime_limit_minutes >= 0 && value.weekly_double_overtime_limit_minutes <= 10080 ? value.weekly_double_overtime_limit_minutes : WEEKLY_DOUBLE_OVERTIME_LIMIT_MINUTES,
  overtime_double_factor: value.overtime_double_factor !== undefined && Number.isFinite(value.overtime_double_factor) && value.overtime_double_factor >= 1 && value.overtime_double_factor <= 10 ? value.overtime_double_factor : 2,
  overtime_triple_factor: value.overtime_triple_factor !== undefined && Number.isFinite(value.overtime_triple_factor) && value.overtime_triple_factor >= 1 && value.overtime_triple_factor <= 10 ? value.overtime_triple_factor : 3,
  min_exit_after_entry_minutes: value.min_exit_after_entry_minutes !== undefined && Number.isInteger(value.min_exit_after_entry_minutes) && value.min_exit_after_entry_minutes >= 0 && value.min_exit_after_entry_minutes <= MAX_MIN_EXIT_AFTER_ENTRY_MINUTES ? value.min_exit_after_entry_minutes : DEFAULT_MIN_EXIT_AFTER_ENTRY_MINUTES,
});
export function validateAttendanceCompanyPolicy(value: AttendanceCompanyPolicy) {
  const result = attendanceCompanyPolicy(value);
  if (value.weekly_double_overtime_limit_minutes !== undefined && (!Number.isInteger(value.weekly_double_overtime_limit_minutes) || Number(value.weekly_double_overtime_limit_minutes) < 0 || Number(value.weekly_double_overtime_limit_minutes) > 10080)) throw new Error('El límite semanal debe ser minutos enteros entre 0 y 10080.');
  for (const factor of [value.overtime_double_factor, value.overtime_triple_factor]) if (!Number.isFinite(factor) || Number(factor) < 1 || Number(factor) > 10) throw new Error('Los factores deben estar entre 1 y 10.');
  if (value.min_exit_after_entry_minutes !== undefined && (!Number.isInteger(value.min_exit_after_entry_minutes) || value.min_exit_after_entry_minutes < 0 || value.min_exit_after_entry_minutes > MAX_MIN_EXIT_AFTER_ENTRY_MINUTES)) throw new Error(`El tiempo mínimo entre Entrada y Salida debe ser minutos enteros entre 0 y ${MAX_MIN_EXIT_AFTER_ENTRY_MINUTES}.`);
  return result;
}
export const attendanceDelayAfterGrace = (difference: number, grace: number) => difference > grace ? difference : 0;
/** Tope semanal vigente en la fecha local de Hermosillo (YYYY-MM-DD). */
export function attendanceWeeklyLimitCap(date = getHermosilloToday()) {
  return date <= '2026-12-31' ? 48 : 46;
}
export function effectiveAttendanceWeeklyLimit(configured: number | undefined, date = getHermosilloToday()) {
  const cap = attendanceWeeklyLimitCap(date);
  return configured !== undefined && Number.isFinite(configured) && configured > 0 ? Math.min(configured, cap) : cap;
}
export function scheduledMinutes(start: string, end: string) {
  const minute = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
  const difference = minute(end) - minute(start);
  return difference > 0 ? difference : difference + 1440;
}
export function coverageEstimate(hours: number, presenceHours: number, effectiveHours: number, weeklyLimit: number) {
  if (![hours, presenceHours, effectiveHours, weeklyLimit].every(Number.isFinite) || hours <= 0 || presenceHours <= 0 || effectiveHours <= 0 || effectiveHours > presenceHours || weeklyLimit <= 0) throw new Error('Completa horas positivas y un reposo menor que la jornada.');
  return { presencePeople: Math.ceil(hours * effectiveHours / presenceHours / weeklyLimit), continuousPeople: Math.ceil(hours / weeklyLimit), presencePerPerson: weeklyLimit * presenceHours / effectiveHours };
}