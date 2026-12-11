import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { payrollRows, attendanceExportRow, attendanceCsv, blankShiftDraft, shiftDraftFromShift, shiftCommandPayload, type AttendanceEmployee, type AttendanceEvent, type AttendanceShift } from './attendance';

const shift: AttendanceShift = { id: 's', name: 'Turno', start_time: '08:00', end_time: '16:00', break_start: null, break_end: null, automatic_break: false, working_days: [5], bank_policy: 'automatic' };
const employee: AttendanceEmployee = { id: 'e', name: 'Ana', department: 'Planta', position: 'Operadora', shift_id: 's', status: 'active', created_at: '2026-12-01T00:00:00Z' };
const event = (action: AttendanceEvent['action'], time: string, balance?: number): AttendanceEvent => ({ id: action, employee_id: 'e', action, occurred_at: `2026-12-11T${time}:00-07:00`, latitude: null, longitude: null, lot: null, bank_balance_minutes: balance });

test('saldo adicional no modifica horas reales, retardo ni extras anteriores', () => {
  const original = payrollRows([employee], [event('entry', '07:45'), event('exit', '16:00')], [shift])[0];
  const bank = payrollRows([employee], [event('entry', '07:45', 15), event('exit', '16:00', 15)], [shift])[0];
  assert.equal(bank.hours, 8.25);
  assert.equal(bank.hours, original.hours);
  assert.equal(bank.late, original.late);
  assert.equal(bank.overtimeMinutes, original.overtimeMinutes);
  assert.equal(bank.timeBalanceMinutes, 15);
});
test('saldo acumulado final conserva cero, positivos y negativos en esquema de Excel y CSV', () => {
  const base = payrollRows([employee], [event('entry', '08:00'), event('exit', '16:00')], [shift])[0];
  for (const value of [0, 15, -10]) {
    const row = { ...base, timeBalanceMinutes: value };
    assert.equal(attendanceExportRow(row).at(-1), value);
    assert.equal(attendanceCsv([row]).split('\r\n').at(-1)?.split(',').at(-1), value < 0 ? `"'${value}"` : `"${value}"`);
  }
});
test('marcas anteriores y jornadas sin cerrar no inventan saldo ni horas', () => {
  const historical = payrollRows([employee], [event('entry', '08:00'), event('exit', '16:00')], [shift])[0];
  assert.equal(historical.timeBalanceMinutes, null);
  assert.equal(attendanceExportRow(historical).at(-1), '');
  const pending = payrollRows([employee], [event('entry', '07:45', 15)], [shift])[0];
  assert.equal(pending.hours, null);
  assert.equal(pending.timeBalanceMinutes, 15);
});
test('nuevos turnos empiezan estrictos y cada edición conserva la política seleccionada', () => {
  assert.equal(blankShiftDraft().bank_policy, 'strict');
  const draft = shiftDraftFromShift(shift);
  assert.equal(draft.bank_policy, 'automatic');
  for (const policy of ['automatic', 'weekly', 'manual', 'strict'] as const) {
    const payload = shiftCommandPayload({ ...draft, bank_policy: policy }, 's');
    assert.equal(payload.bank_policy, policy);
    assert.equal(payload.start_time, '08:00');
    assert.equal(payload.end_time, '16:00');
  }
});