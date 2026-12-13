import { describe, test } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  DEFAULT_MIN_EXIT_AFTER_ENTRY_MINUTES,
  MAX_MIN_EXIT_AFTER_ENTRY_MINUTES,
  attendanceCompanyPolicy,
  validateAttendanceCompanyPolicy,
} from './attendanceProtocol';

const policyWithMinutes = (minutes: number) => validateAttendanceCompanyPolicy({
  ...attendanceCompanyPolicy({}),
  min_exit_after_entry_minutes: minutes,
});

describe('Tempocerca configurable entre Entrada y Salida', () => {
  test('una empresa nueva comienza con 15 minutos', () => {
    assert.equal(DEFAULT_MIN_EXIT_AFTER_ENTRY_MINUTES, 15);
    assert.equal(attendanceCompanyPolicy({}).min_exit_after_entry_minutes, 15);
  });

  test('la empresa puede elegir otro tiempo y conservarlo al guardar', () => {
    assert.equal(policyWithMinutes(30).min_exit_after_entry_minutes, 30);
  });

  test('cero minutos desactiva la tempocerca', () => {
    assert.equal(policyWithMinutes(0).min_exit_after_entry_minutes, 0);
  });

  test('no acepta valores negativos, mayores a 120 ni fracciones', () => {
    assert.equal(MAX_MIN_EXIT_AFTER_ENTRY_MINUTES, 120);
    for (const minutes of [-1, 121, 1.5]) {
      assert.throws(() => policyWithMinutes(minutes), /0 y 120/);
    }
  });
});
