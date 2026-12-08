import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { blankShiftDraft, shiftCommandPayload, payrollRows, effectiveStatus, lateMinutes, missingAttendance, validateVerificationTimes, type AttendanceEmployee, type AttendanceEvent, type AttendanceShift } from './attendance';
import { presenceRoundState, type PresenceRound } from './attendancePresence';

test('lunes y martes conservan sus propias revisiones; sábado sin descanso y domingo apagado', () => {
  const draft = blankShiftDraft(); draft.name = 'Matutino';
  draft.days = draft.days.map(day => day.day === 1 ? { ...day, enabled: true, start_time: '08:00', end_time: '16:00', verification_times: ['10:00', '15:00'] } : day.day === 2 ? { ...day, enabled: true, start_time: '09:00', end_time: '17:00', verification_times: ['11:00'] } : day.day === 6 ? { ...day, enabled: true, start_time: '08:00', end_time: '13:00', verification_times: ['10:00'] } : day);
  const payload = shiftCommandPayload(draft);
  assert.deepEqual(payload.day_schedules.map(day => day.verification_times), [['10:00', '15:00'], ['11:00'], ['10:00']]);
  assert.equal(payload.day_schedules.find(day => day.day === 6)?.break_start, null);
  assert.equal(payload.day_schedules.some(day => day.day === 0), false);
});
test('verificaciones fuera del turno, incompletas o repetidas se rechazan', () => {
  const base = { day: 1, start_time: '08:00', end_time: '16:00' };
  for (const times of [['07:59'], ['16:00'], [''], ['10:00', '10:00']]) assert.throws(() => validateVerificationTimes({ ...base, verification_times: times }));
  assert.deepEqual(validateVerificationTimes({ ...base, verification_times: ['10:00', '15:00'] }), ['10:00', '15:00']);
});
test('turno nocturno admite revisiones después de medianoche, no fuera del turno', () => {
  const base = { day: 1, start_time: '22:00', end_time: '06:00' };
  assert.deepEqual(validateVerificationTimes({ ...base, verification_times: ['23:00', '02:00'] }), ['23:00', '02:00']);
  assert.throws(() => validateVerificationTimes({ ...base, verification_times: ['12:00'] }));
});
test('programar revisiones no cambia horas, retardo, descanso ni faltas laborales', () => {
  const shift: AttendanceShift = { id: 's', name: 'Matutino', start_time: '08:00', end_time: '16:00', break_start: '12:00', break_end: '12:30', automatic_break: true, working_days: [1], day_schedules: [{ day: 1, start_time: '08:00', end_time: '16:00', break_start: '12:00', break_end: '12:30' }] };
  const employee: AttendanceEmployee = { id: 'e', name: 'QA', department: 'Empaque', position: 'QA', shift_id: 's', status: 'active', created_at: '2026-12-01T00:00:00Z' };
  const event = (action: AttendanceEvent['action'], hour: string): AttendanceEvent => ({ id: action, employee_id: 'e', action, occurred_at: `2026-12-07T${hour}:00-07:00`, latitude: null, longitude: null, lot: null });
  const events = [event('entry', '08:00'), event('exit', '16:00')];
  const withChecks = { ...shift, day_schedules: shift.day_schedules?.map(day => ({ ...day, verification_times: ['10:00', '15:00'] })) };
  assert.deepEqual(payrollRows([employee], events, [withChecks]), payrollRows([employee], events, [shift]));
  assert.equal(payrollRows([employee], events, [withChecks])[0]?.workSeconds, 27000);
  assert.equal(lateMinutes(events[0]?.occurred_at ?? '', withChecks), 0);
  assert.equal(effectiveStatus(events[0], withChecks, '2026-12-07T12:15:00-07:00'), 'automatic_break');
  assert.deepEqual(missingAttendance([employee], events, [withChecks], '2026-12-07', '2026-12-07', '2026-12-07T17:00:00-07:00'), []);
});
test('revisión abre a su hora y cierra con el turno sin modificar asistencia', () => {
  const round: PresenceRound = { shift_id: 's', shift_name: 'Matutino', scheduled_at: '2026-12-07T10:00:00-07:00', ends_at: '2026-12-07T16:00:00-07:00', verified: 0, expected: 1 };
  assert.equal(presenceRoundState(round, Date.parse('2026-12-07T09:59:59-07:00')), 'scheduled');
  assert.equal(presenceRoundState(round, Date.parse('2026-12-07T10:00:00-07:00')), 'open');
  assert.equal(presenceRoundState(round, Date.parse('2026-12-07T16:00:00-07:00')), 'closed');
});