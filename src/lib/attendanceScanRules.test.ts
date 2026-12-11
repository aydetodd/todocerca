import { describe, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { attendanceScanSequenceError } from './attendanceScanRules';

describe('Una sola marca de cada tipo por jornada', () => {
  test('una segunda entrada avisa y no se repite', () => {
    assert.match(attendanceScanSequenceError('entry', 'entry', true) ?? '', /entrada ya estaba registrada/);
  });

  test('una segunda salida avisa y no se repite', () => {
    assert.match(attendanceScanSequenceError('exit', 'exit', true) ?? '', /salida ya estaba registrada/);
  });

  test('descanso y regreso solo se admiten una vez por jornada', () => {
    assert.match(attendanceScanSequenceError('break', 'return', true) ?? '', /descanso ya estaba registrado/);
    assert.match(attendanceScanSequenceError('return', 'return', true) ?? '', /regreso ya estaba registrado/);
  });

  test('después de una salida puede comenzar otra jornada', () => {
    assert.equal(attendanceScanSequenceError('entry', 'exit', false), null);
  });

  test('no se admite salida o descanso antes de la entrada', () => {
    assert.equal(attendanceScanSequenceError('exit', null, false), 'Primero registra Entrada.');
    assert.equal(attendanceScanSequenceError('break', null, false), 'Primero registra Entrada.');
  });

  test('el regreso automático sin descanso escaneado se conserva', () => {
    assert.equal(attendanceScanSequenceError('return', 'entry', false), null);
    assert.equal(attendanceScanSequenceError('exit', 'return', false), null);
  });
});
