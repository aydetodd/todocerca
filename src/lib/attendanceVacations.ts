import { attendanceScheduleForDate, type AttendanceEmployee, type PayrollRow, type AttendanceShift } from './attendance';
import { getHermosilloToday } from './utils';
import { type AttendanceCalendarDay } from './attendanceCalendar';
export type VacationEmployee = { id: string; name: string; department: string; hire_date: string | null };
export type VacationCycle = { id: string; employee_id: string; service_year: number; entitlement: number; used_before: number };
export type VacationRecord = { id: string; employee_id: string; service_year: number; dates: string[]; status: 'approved' | 'cancelled'; note: string };
export type VacationPage = { today: string; employees: VacationEmployee[]; cycles: VacationCycle[]; vacations: VacationRecord[]; has_more: boolean };
export function vacationMinimum(years: number) { return years < 1 ? 0 : years <= 5 ? 10 + years * 2 : 22 + Math.floor((years - 6) / 5) * 2; }
export function validHireDate(date: string, today = getHermosilloToday()) {
 const parsed = new Date(`${date}T00:00:00Z`);
 return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date && date >= '1900-01-01' && date <= today;
}
export function vacationAnniversary(hire: string, years: number) {
 const year = Number(hire.slice(0, 4)) + years, month = Number(hire.slice(5, 7)), day = Number(hire.slice(8));
 const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
 return `${year}-${String(month).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
}
export function vacationService(hire: string | null, today = getHermosilloToday()) {
 if (!hire || !validHireDate(hire, today)) return null;
 let years = Number(today.slice(0, 4)) - Number(hire.slice(0, 4));
 if (vacationAnniversary(hire, years) > today) years--;
 const next = vacationAnniversary(hire, years + 1);
 const daysUntil = Math.round((Date.parse(next) - Date.parse(today)) / 86400000);
 const anniversary = vacationAnniversary(hire, years);
 const d = new Date(`${anniversary}T00:00:00Z`), day = d.getUTCDate();
 d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 6);
 const deadline = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()))).toISOString().slice(0, 10);
 return { years, minimum: vacationMinimum(years), next, daysUntil, anniversary, deadline };
}
export function vacationBalance(cycle: VacationCycle | undefined, records: VacationRecord[]) {
 if (!cycle) return null;
 const registered = records.filter(v => v.employee_id === cycle.employee_id && v.service_year === cycle.service_year && v.status === 'approved').reduce((n, v) => n + v.dates.length, 0);
 return { entitlement: cycle.entitlement, used: cycle.used_before + registered, remaining: cycle.entitlement - cycle.used_before - registered };
}
export function vacationWorkingDates(from: string, to: string, shift: AttendanceShift | undefined, calendar: AttendanceCalendarDay[]) {
 if (!from || !to || from > to || (Date.parse(to) - Date.parse(from)) / 86400000 > 366) return [];
 const excluded = new Set(calendar.filter(d => !['normal','extraordinary_work'].includes(d.day_type)).map(d => d.day));
 const dates: string[] = [];
 for (let at = Date.parse(from); at <= Date.parse(to); at += 86400000) {
  const date = new Date(at).toISOString().slice(0,10), weekday = new Date(at).getUTCDay();
  if (shift && !shift.archived_at && attendanceScheduleForDate(shift, date) && weekday !== shift.rest_weekday && !excluded.has(date)) dates.push(date);
 }
 return dates;
}

export function vacationReportRows(employees: AttendanceEmployee[], existing: PayrollRow[], from: string, to: string, today = getHermosilloToday()): PayrollRow[] {
 const occupied = new Set(existing.map(row => `${row.employeeId}|${row.date}`));
 return employees.flatMap(employee => (employee.vacation_dates ?? []).filter(date => date >= from && date <= to && date <= today && !occupied.has(`${employee.id}|${date}`)).map(date => ({ employeeId: employee.id, name: employee.name, department: employee.department, date, entry: 'Sin checada', exit: '—', hours: null, workSeconds: null, type: 'Vacaciones', late: null, dayClassification: 'Vacaciones autorizadas' })));
}
