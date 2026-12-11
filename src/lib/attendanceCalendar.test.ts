import { describe, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { attendanceDayClassification, calendarMonths, calendarRowsWithoutWork, filterByDayClassification, withoutSpecialDayAbsences } from './attendanceCalendar';
import { attendanceExportRow, payrollRows, type AttendanceEmployee, type AttendanceEvent, type AttendanceShift, type PayrollRow } from './attendance';

const employee: AttendanceEmployee = { id: 'e', name: 'Empleado', position: 'Operador', department: 'Planta', shift_id: 's', status: 'active', created_at: '2026-01-01T00:00:00Z' };
const shift: AttendanceShift = { id: 's', name: 'Semanal', start_time: '08:00', end_time: '16:00', break_start: null, break_end: null, automatic_break: false, rest_weekday: 0 };
const base: PayrollRow = { employeeId: 'e', name: 'Empleado', department: 'Planta', date: '2026-12-25', entry: '08:00', exit: '16:00', hours: 8, type: 'Normal', late: 0, dayType: 'official_holiday', dayClassification: 'Festivo Trabajado' };

describe('Calendario corporativo', () => {
 test('clasifica festivo trabajado y festivo descanso', () => {
  assert.equal(attendanceDayClassification('official_holiday', true), 'Festivo Trabajado');
  assert.equal(attendanceDayClassification('official_holiday', false), 'Festivo Descanso');
 });
 test('clasifica descanso obligatorio trabajado', () => assert.equal(attendanceDayClassification('mandatory_rest', true), 'Descanso Obligatorio Trabajado'));
 test('una ausencia en descanso no pagado queda clara para nómina', () => assert.equal(attendanceDayClassification('unpaid_leave', false), 'Ausencia No Pagada'));
 test('trabajo extraordinario se clasifica como jornada extra solamente al trabajar', () => {
  assert.equal(attendanceDayClassification('extraordinary_work', true), 'Jornada Extra');
  assert.equal(attendanceDayClassification('extraordinary_work', false), 'Trabajo Extraordinario sin checada');
 });
 test('agrega una ausencia no pagada aunque no exista ninguna checada', () => {
  const rows = calendarRowsWithoutWork([employee], [], [shift], [{ day: '2026-12-11', day_type: 'unpaid_leave', name: 'Puente', custom: true }], '2026-12-11', '2026-12-11', '2026-12-11');
  assert.equal(rows.length, 1); assert.equal(rows[0]?.dayClassification, 'Ausencia No Pagada'); assert.equal(rows[0]?.entry, 'Sin checada');
 });
 test('el descanso semanal del turno aparece sin duplicar una jornada ya registrada', () => {
  const rows = calendarRowsWithoutWork([employee], [base], [shift], [], '2026-12-25', '2026-12-27', '2026-12-31');
  assert.equal(rows.length, 1); assert.equal(rows[0]?.date, '2026-12-27'); assert.equal(rows[0]?.dayClassification, 'Descanso Obligatorio');
 });
 test('no inventa una ausencia no pagada en una fecha futura', () => {
  const rows = calendarRowsWithoutWork([employee], [], [shift], [{ day: '2026-12-25', day_type: 'unpaid_leave', name: 'Puente', custom: true }], '2026-12-25', '2026-12-25', '2026-12-11');
  assert.equal(rows.length, 0);
 });
 test('la jornada conserva el tipo sellado en la entrada y lo exporta', () => {
  const entry: AttendanceEvent = { id: 'entry', employee_id: 'e', action: 'entry', occurred_at: '2026-12-25T08:00:00-07:00', latitude: null, longitude: null, lot: null, day_type: 'extraordinary_work' };
  const exit: AttendanceEvent = { ...entry, id: 'exit', action: 'exit', occurred_at: '2026-12-25T16:00:00-07:00', day_type: 'official_holiday' };
  const rows = payrollRows([employee], [entry, exit], [shift]);
  assert.equal(rows[0]?.dayClassification, 'Jornada Extra');
  assert.equal(attendanceExportRow(rows[0]!)[10], 'Jornada Extra');
 });
 test('el filtro distingue festivos trabajados', () => assert.equal(filterByDayClassification([base], 'Festivo Trabajado').length, 1));
 test('un festivo o descanso no pagado no se duplica como falta ordinaria', () => {
  const missing = [{ employeeId: 'e', date: '2026-12-25' }, { employeeId: 'e', date: '2026-12-11' }, { employeeId: 'e', date: '2026-12-27' }, { employeeId: 'e', date: '2026-12-10' }];
  const filtered = withoutSpecialDayAbsences(missing, [employee], [shift], [{ day: '2026-12-25', day_type: 'official_holiday', name: 'Navidad', custom: false }, { day: '2026-12-11', day_type: 'unpaid_leave', name: 'Puente', custom: true }]);
  assert.deepEqual(filtered, [{ employeeId: 'e', date: '2026-12-10' }]);
 });
 test('el calendario mensual conserva el espacio inicial del día de semana', () => {
  const months = calendarMonths([{ day: '2026-12-01', day_type: 'normal', name: null, custom: false }]);
  assert.equal(months[0]?.offset, 2); assert.equal(months[0]?.days[2]?.day, '2026-12-01');
 });
});
