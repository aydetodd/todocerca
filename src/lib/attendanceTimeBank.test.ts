import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { timeBankEntryDelta, timeBankExitDelta, timeBankExpectedExit, timeBankWeekStart, timeBankWeeklyBalance, timeBankPolicy } from './attendanceTimeBank';

test('07:45 frente a 08:00 suma 15 minutos; 08:10 resta 10, sin tolerancia', () => {
  assert.equal(timeBankEntryDelta('2026-12-11T08:00:00-07:00', '2026-12-11T07:45:00-07:00'), 15);
  assert.equal(timeBankEntryDelta('2026-12-11T08:00:00-07:00', '2026-12-11T08:10:00-07:00'), -10);
});
test('neteo automático ajusta salida a 15:45 o 16:10 sin cambiar horario', () => {
  assert.equal(timeBankExpectedExit('2026-12-11T16:00:00-07:00', 15, 'automatic'), '2026-12-11T22:45:00.000Z');
  assert.equal(timeBankExpectedExit('2026-12-11T16:00:00-07:00', -10, 'automatic'), '2026-12-11T23:10:00.000Z');
});
test('salir diez minutos antes consume diez; salir después compensa diez', () => {
  assert.equal(timeBankExitDelta('2026-12-11T16:00:00-07:00', '2026-12-11T15:50:00-07:00'), -10);
  assert.equal(timeBankExitDelta('2026-12-11T16:00:00-07:00', '2026-12-11T16:10:00-07:00'), 10);
  assert.equal(-10 + timeBankExitDelta('2026-12-11T16:00:00-07:00', '2026-12-11T16:10:00-07:00'), 0);
});
test('neteo manual conserva salida hasta aprobación explícita', () => {
  assert.equal(timeBankExpectedExit('2026-12-11T16:00:00-07:00', 15, 'manual'), '2026-12-11T23:00:00.000Z');
  assert.equal(timeBankExpectedExit('2026-12-11T16:00:00-07:00', 15, 'manual', true), '2026-12-11T22:45:00.000Z');
});
test('sin neteo no ajusta salida aunque haya diferencia positiva o negativa', () => {
  for (const balance of [15, -10]) assert.equal(timeBankExpectedExit('2026-12-11T16:00:00-07:00', balance, 'strict'), '2026-12-11T23:00:00.000Z');
});
test('lunes reinicia saldo positivo y negativo, conservando marcas anteriores', () => {
  const marks = [{ workday: '2026-12-13', delta_minutes: 15 }, { workday: '2026-12-14', delta_minutes: -10 }];
  assert.equal(timeBankWeeklyBalance(marks, '2026-12-13T23:59:59-07:00'), 15);
  assert.equal(timeBankWeeklyBalance(marks, '2026-12-14T00:00:00-07:00'), -10);
  assert.equal(timeBankWeeklyBalance([{ workday: '2026-12-13', delta_minutes: -10 }], '2026-12-14T00:00:00-07:00'), 0);
  assert.equal(marks[0].delta_minutes, 15);
});
test('semana nocturna usa UTC-7, no la fecha UTC del teléfono', () => {
  assert.equal(timeBankWeekStart('2026-12-14T06:59:59Z'), '2026-12-07');
  assert.equal(timeBankWeekStart('2026-12-14T07:00:00Z'), '2026-12-14');
});
test('rechaza políticas desconocidas, no interpreta valores arbitrarios', () => {
  assert.throws(() => timeBankPolicy('other'), /política/);
});