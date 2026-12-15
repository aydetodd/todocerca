import type { AttendanceEmployee } from './attendance';

export type AttendancePrintRange = { from: number; to: number };

export function validateAttendancePrintRange(from: string, to: string): AttendancePrintRange {
  if (!/^\d{1,2}$/.test(from.trim()) || !/^\d{1,2}$/.test(to.trim())) {
    throw new Error('Escribe las dos terminaciones, entre 11 y 99.');
  }
  const start = Number(from);
  const end = Number(to);
  if (start < 11 || start > 99 || end < 11 || end > 99) {
    throw new Error('Las terminaciones deben estar entre 11 y 99.');
  }
  if (start > end) throw new Error('La terminación inicial no puede ser mayor que la final.');
  return { from: start, to: end };
}

export function attendanceEmployeesInRange(employees: AttendanceEmployee[], from: string, to: string): AttendanceEmployee[] {
  const range = validateAttendancePrintRange(from, to);
  return employees
    .filter(employee => employee.status === 'active' && employee.sub_index != null && employee.sub_index >= range.from && employee.sub_index <= range.to)
    .sort((a, b) => (a.card_number ?? '').localeCompare(b.card_number ?? '', 'es', { numeric: true }) || a.name.localeCompare(b.name, 'es'));
}
