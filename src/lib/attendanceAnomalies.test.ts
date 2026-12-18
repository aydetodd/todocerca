import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { anomalyPost, anomalyStatus, isRepeatAnomaly, pendingAnomalies, type AttendanceAnomaly } from './attendanceAnomalies';

const person = (id: string, name: string, position = '', department = '') => ({ id, name, position, department });

const anomaly = (over: Partial<AttendanceAnomaly>): AttendanceAnomaly => ({
  id: 'a1', employee: person('e1', 'Ana', 'Operador', 'Producción'), other: person('e2', 'Luis', 'Operador', 'Producción'),
  gap_seconds: 1.4, occurrences: 1, repeat_count: 3, occurred_at: '2026-12-18T09:00:00-07:00', status: 'pending', resolved_at: null, ...over,
});

test('los estados se muestran en español para quien comprueba', () => {
  assert.equal(anomalyStatus('pending'), 'Pendiente');
  assert.equal(anomalyStatus('verified'), 'Verificado / Correcto');
  assert.equal(anomalyStatus('absent'), 'Ausente en puesto');
});

test('la reincidencia se marca al llegar a las tres veces de la semana', () => {
  assert.equal(isRepeatAnomaly(anomaly({ occurrences: 2 })), false);
  assert.equal(isRepeatAnomaly(anomaly({ occurrences: 3 })), true);
  assert.equal(isRepeatAnomaly(anomaly({ occurrences: 4 })), true);
});

test('solo las alertas pendientes esperan comprobación', () => {
  const list = [anomaly({ id: 'a1' }), anomaly({ id: 'a2', status: 'verified' }), anomaly({ id: 'a3', status: 'absent' })];
  assert.deepEqual(pendingAnomalies(list).map(item => item.id), ['a1']);
});

test('el puesto muestra puesto y departamento separados por un punto', () => {
  assert.equal(anomalyPost(person('e1', 'Ana', 'Operador', 'Producción')), 'Operador · Producción');
  assert.equal(anomalyPost(person('e1', 'Ana', 'Operador')), 'Operador');
  assert.equal(anomalyPost(person('e1', 'Ana')), '');
});
