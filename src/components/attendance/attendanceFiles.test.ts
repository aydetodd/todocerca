import { describe, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { attendanceEmployeePrint } from './attendanceFiles';
const company = { companyName: 'Disfrut del Noroeste SA de CV', companyAddress: 'Doctor Aguilar 272' };
const p = (n: number) => ({ name: `Persona ${n}`, number: `52260300000032${10 + n}` });

describe('Impresión de gafetes de asistencia', () => {
  test('cuatro personas caben en una hoja, una QaRd por persona', () => {
    const cards = attendanceEmployeePrint([p(1), p(2), p(3), p(4)], company);
    assert.equal(cards.length, 4);
    assert.deepEqual(cards.map(c => c.alias), ['Persona 1', 'Persona 2', 'Persona 3', 'Persona 4']);
    assert.ok(cards.every(c => c.copias === 1 && c.operational?.balanceMxn === 0));
  });
  test('cinco personas no se cortan: la quinta continúa en otra hoja', () => {
    const cards = attendanceEmployeePrint([p(1), p(2), p(3), p(4), p(5)], company);
    assert.equal(cards.length, 5);
    assert.equal(cards[4].alias, 'Persona 5');
  });
  test('no repite a la misma persona en la hoja', () => {
    assert.equal(attendanceEmployeePrint([p(1), p(1), p(2)], company).length, 2);
  });
  test('no imprime un número QaRd incompleto', () => {
    assert.throws(() => attendanceEmployeePrint([{ name: 'X', number: '3211' }], company), /número QaRd válido/);
  });
});
