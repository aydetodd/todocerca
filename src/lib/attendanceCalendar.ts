import type { AttendanceEmployee, AttendanceEvent, AttendanceShift, PayrollRow } from './attendance';

export type AttendanceDayType = 'normal' | 'official_holiday' | 'mandatory_rest' | 'unpaid_leave' | 'custom_holiday' | 'extraordinary_work';
export type AttendanceCalendarDay = { day: string; day_type: AttendanceDayType; name: string | null; custom: boolean };

export const attendanceDayTypes: { id: Exclude<AttendanceDayType, 'normal'>; label: string; description: string }[] = [
 { id: 'official_holiday', label: 'Día Festivo Oficial', description: 'Si trabaja: Festivo Trabajado. Si no: Festivo Descanso.' },
 { id: 'mandatory_rest', label: 'Día de Descanso Obligatorio', description: 'El descanso semanal se configura en cada turno.' },
 { id: 'unpaid_leave', label: 'Día de Descanso No Pagado', description: 'Si no checa: Ausencia No Pagada para nómina.' },
 { id: 'custom_holiday', label: 'Día Festivo Personalizado', description: 'Aniversario, fiesta local o asueto adicional.' },
 { id: 'extraordinary_work', label: 'Día de Trabajo Extraordinario', description: 'Si trabaja, se clasifica como Jornada Extra.' },
];

export const attendanceDayTypeLabel = (type: string | null | undefined) => attendanceDayTypes.find(item => item.id === type)?.label ?? (type === 'normal' ? 'Día Normal' : 'Sin clasificar');

export function attendanceDayClassification(type: string | null | undefined, worked: boolean) {
 if (!type) return 'Sin clasificar';
 if (type === 'official_holiday') return worked ? 'Festivo Trabajado' : 'Festivo Descanso';
 if (type === 'mandatory_rest') return worked ? 'Descanso Obligatorio Trabajado' : 'Descanso Obligatorio';
 if (type === 'unpaid_leave') return worked ? 'Descanso No Pagado Trabajado' : 'Ausencia No Pagada';
 if (type === 'custom_holiday') return worked ? 'Festivo Personalizado Trabajado' : 'Festivo Personalizado Descanso';
 if (type === 'extraordinary_work') return worked ? 'Jornada Extra' : 'Trabajo Extraordinario sin checada';
 return worked ? 'Día Normal' : 'Sin clasificar';
}

export function filterByDayClassification(rows: PayrollRow[], classification: string) {
 return classification ? rows.filter(row => row.dayClassification === classification) : rows;
}

/** Agrega días especiales sin checada para que nómina no tenga que adivinarlos. */
export function calendarRowsWithoutWork(employees: AttendanceEmployee[], existing: PayrollRow[], shifts: AttendanceShift[], calendar: AttendanceCalendarDay[], from: string, to: string, today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Hermosillo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())): PayrollRow[] {
 const occupied = new Set(existing.map(row => `${row.employeeId}|${row.date}`));
 const configured = new Map(calendar.map(item => [item.day, item]));
 const result: PayrollRow[] = [];
 for (let at = Date.parse(`${from}T00:00:00-07:00`); at <= Date.parse(`${to}T00:00:00-07:00`); at += 86400000) {
  const day = new Date(at).toISOString().slice(0, 10);
  if (day > today) continue;
  const weekday = new Date(at).getUTCDay();
  for (const employee of employees) {
   if (employee.status !== 'active' || occupied.has(`${employee.id}|${day}`) || Date.parse(employee.created_at) > at + 86400000) continue;
   const shift = shifts.find(item => item.id === employee.shift_id);
   const custom = configured.get(day);
   const type = custom?.day_type ?? (shift?.rest_weekday === weekday ? 'mandatory_rest' : 'normal');
   if (type === 'normal' || type === 'extraordinary_work') continue;
   result.push({ employeeId: employee.id, name: employee.name, department: employee.department, date: day, entry: 'Sin checada', exit: '—', hours: null, workSeconds: null, type: 'Sin jornada', late: null, overtimeMinutes: null, dayType: type, dayClassification: attendanceDayClassification(type, false) });
  }
 }
 return result;
}

export function withoutSpecialDayAbsences<T extends { employeeId: string; date: string }>(missing: T[], employees: AttendanceEmployee[], shifts: AttendanceShift[], calendar: AttendanceCalendarDay[]) {
 const configured = new Map(calendar.map(item => [item.day, item]));
 return missing.filter(item => {
  const employee = employees.find(candidate => candidate.id === item.employeeId);
  const shift = shifts.find(candidate => candidate.id === employee?.shift_id);
  const weekday = new Date(`${item.date}T00:00:00-07:00`).getUTCDay();
  const type = configured.get(item.date)?.day_type ?? (shift?.rest_weekday === weekday ? 'mandatory_rest' : 'normal');
  return type === 'normal' || type === 'extraordinary_work';
 });
}

export function calendarMonths(days: AttendanceCalendarDay[]) {
 const months: { key: string; label: string; offset: number; days: (AttendanceCalendarDay | null)[] }[] = [];
 for (const item of days) {
  const key = item.day.slice(0, 7);
  let month = months.find(value => value.key === key);
  if (!month) {
   const first = Date.parse(`${key}-01T00:00:00-07:00`);
   month = { key, label: new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Hermosillo', month: 'long', year: 'numeric' }).format(new Date(first)), offset: new Date(first).getUTCDay(), days: [] };
   months.push(month);
  }
  month.days.push(item);
 }
 months.forEach(month => { month.days = [...Array<AttendanceCalendarDay | null>(month.offset).fill(null), ...month.days]; });
 return months;
}
