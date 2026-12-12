import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { attendanceExportColumns, attendanceExportRow, blankShiftDraft, earlyExitMinutes, payrollRows, shiftCommandPayload, shiftDraftFromShift, type AttendanceEmployee, type AttendanceEvent, type AttendanceShift } from './attendance';
import { attendanceCompanyPolicy, effectiveShiftGracePolicy, validateAttendanceCompanyPolicy, WEEKLY_DOUBLE_OVERTIME_LIMIT_MINUTES } from './attendanceProtocol';

const shift: AttendanceShift = { id: 's', name: 'Política', start_time: '08:00', end_time: '18:00', break_start: '13:00', break_end: '14:00', automatic_break: false, working_days: [5], entry_grace_minutes: 10, break_grace_minutes: 5, return_grace_minutes: 10, exit_grace_minutes: 5 };
const employee: AttendanceEmployee = { id: 'e', name: 'Ana', department: 'Planta', position: 'Operadora', shift_id: 's', status: 'active', created_at: '2026-12-01T00:00:00Z' };
const event = (action: AttendanceEvent['action'], time: string, extra: Partial<AttendanceEvent> = {}): AttendanceEvent => ({ id: `${action}-${time}`, employee_id: 'e', action, occurred_at: `2026-12-11T${time}:00-07:00`, latitude: null, longitude: null, lot: null, ...extra });

test('cada turno conserva sus cuatro tolerancias y valida enteros de 0 a 120', () => {
  const draft = blankShiftDraft();
  assert.deepEqual([draft.entry_grace_minutes, draft.break_grace_minutes, draft.return_grace_minutes, draft.exit_grace_minutes], [15, 15, 15, 15]);
  draft.name = 'Turno'; draft.days[5] = { ...draft.days[5]!, enabled: true, start_time: '08:00', end_time: '18:00', break_start: '13:00', break_end: '14:00' };
  Object.assign(draft, { entry_grace_minutes: 0, break_grace_minutes: 5, return_grace_minutes: 10, exit_grace_minutes: 20 });
  const payload = shiftCommandPayload(draft);
  assert.deepEqual([payload.entry_grace_minutes, payload.break_grace_minutes, payload.return_grace_minutes, payload.exit_grace_minutes], [0, 5, 10, 20]);
  assert.deepEqual(shiftCommandPayload(shiftDraftFromShift({ ...shift, id: 's', ...payload })), payload);
  for (const value of [-1, 121, 1.5]) assert.throws(() => shiftCommandPayload({ ...draft, entry_grace_minutes: value }), /0 y 120/);
});

test('dentro de tolerancia es cero y al rebasarla cuenta toda la entrada y salida', () => {
  const rows = payrollRows([employee], [event('entry', '08:10'), event('exit', '18:05')], [shift]);
  assert.equal(rows[0]?.late, 0); assert.equal(rows[0]?.overtimeMinutes, 0); assert.equal(rows[0]?.earlyExitMinutes, 0);
  const late = payrollRows([employee], [event('entry', '08:11'), event('exit', '18:06')], [shift]);
  assert.equal(late[0]?.late, 11); assert.equal(late[0]?.overtimeMinutes, 6);
  assert.equal(earlyExitMinutes('2026-12-11T08:00:00-07:00', '2026-12-11T17:55:00-07:00', shift), 0);
  assert.equal(earlyExitMinutes('2026-12-11T08:00:00-07:00', '2026-12-11T17:54:00-07:00', shift), 6);
});

test('descanso y regreso tienen tolerancias independientes', () => {
  const onTime = payrollRows([employee], [event('entry', '08:00'), event('break', '13:05'), event('return', '14:10'), event('exit', '18:00')], [shift])[0];
  assert.equal(onTime?.breakLateMinutes, 0); assert.equal(onTime?.returnLateMinutes, 0);
  const late = payrollRows([employee], [event('entry', '08:00'), event('break', '13:06'), event('return', '14:11'), event('exit', '18:00')], [shift])[0];
  assert.equal(late?.breakLateMinutes, 6); assert.equal(late?.returnLateMinutes, 11);
});

test('un descanso automático sin escaneo no inventa retardos', () => {
  const row = payrollRows([employee], [event('entry', '08:00'), event('exit', '18:00')], [{ ...shift, automatic_break: true }])[0];
  assert.equal(row?.breakLateMinutes, null); assert.equal(row?.returnLateMinutes, null);
});

test('el desglose confirmado por servidor se conserva en reporte y exportaciones', () => {
  const row = payrollRows([employee], [event('entry', '08:00'), event('exit', '18:06', { automatic_overtime_minutes: 6, overtime_double_minutes: 5, overtime_triple_minutes: 1, overtime_double_limit_minutes: 300, overtime_double_factor: 2.5, overtime_triple_factor: 4 })], [shift])[0];
  assert.equal(row?.overtimeDoubleMinutes, 5); assert.equal(row?.overtimeTripleMinutes, 1);
  const exported = attendanceExportRow(row!);
  assert.equal(exported.at(-5), 5); assert.equal(exported.at(-4), 1); assert.equal(exported.at(-3), 2.5); assert.equal(exported.at(-2), 4); assert.equal(exported.at(-1), 300);
  assert.equal(attendanceExportColumns.at(-4), 'Extra excedente (min)');
  assert.equal(WEEKLY_DOUBLE_OVERTIME_LIMIT_MINUTES, 540);
});

test('la empresa tiene política global y cada turno decide si la usa', () => {
  const global = { entry_grace_minutes: 20, break_grace_minutes: 10, return_grace_minutes: 8, exit_grace_minutes: 6 };
  assert.deepEqual(effectiveShiftGracePolicy({ ...shift, use_company_grace_policy: true }, global), global);
  assert.equal(effectiveShiftGracePolicy({ ...shift, use_company_grace_policy: false }, global).entry_grace_minutes, 10);
});

test('la regla propia admite otro límite y factores sin perder la referencia inicial 540/2/3', () => {
  assert.deepEqual(attendanceCompanyPolicy({}), { entry_grace_minutes: 15, break_grace_minutes: 15, return_grace_minutes: 15, exit_grace_minutes: 15, weekly_double_overtime_limit_minutes: 540, overtime_double_factor: 2, overtime_triple_factor: 3 });
  const custom = validateAttendanceCompanyPolicy({ weekly_double_overtime_limit_minutes: 300, overtime_double_factor: 2.5, overtime_triple_factor: 4 });
  assert.equal(custom.weekly_double_overtime_limit_minutes, 300); assert.equal(custom.overtime_double_factor, 2.5); assert.equal(custom.overtime_triple_factor, 4);
  assert.throws(() => validateAttendanceCompanyPolicy({ weekly_double_overtime_limit_minutes: 10081 }), /10080/);
  assert.throws(() => validateAttendanceCompanyPolicy({ overtime_triple_factor: 0 }), /1 y 10/);
});

test('historial sin desglose queda vacío, no se inventa doble ni triple', () => {
  const row = payrollRows([employee], [event('entry', '08:00'), event('exit', '18:06', { automatic_overtime_minutes: 6 })], [shift])[0];
  assert.equal(row?.overtimeMinutes, 6); assert.equal(row?.overtimeDoubleMinutes, null); assert.equal(row?.overtimeTripleMinutes, null);
  assert.equal(attendanceExportRow(row!).at(-5), ''); assert.equal(attendanceExportRow(row!).at(-4), '');
});
