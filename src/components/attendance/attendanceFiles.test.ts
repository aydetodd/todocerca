import { describe, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { attendanceEmployeePrint } from './attendanceFiles';

describe('Impresión de gafetes de asistencia', () => {
  test('una persona genera exactamente cuatro QaRd activas para la misma hoja', () => {
    const cards = attendanceEmployeePrint(
      { name: 'Martín Villa', number: '5226 0300 0000 3211' },
      { companyName: 'Disfrut del Noroeste SA de CV', companyAddress: 'Doctor Aguilar 272' },
    );
    assert.equal(cards.length, 1);
    assert.equal(cards[0].copias, 4);
    assert.equal(cards[0].activada, true);
  });

  test('el PDF conserva persona, empresa, dirección y saldo operativo de cero', () => {
    const [card] = attendanceEmployeePrint(
      { name: 'Martín Villa', number: '5226030000003211' },
      { companyName: 'Disfrut del Noroeste SA de CV', companyAddress: 'Doctor Aguilar 272' },
    );
    assert.equal(card.qardNumber, '5226030000003211');
    assert.equal(card.alias, 'Martín Villa');
    assert.deepEqual(card.operational, {
      companyName: 'Disfrut del Noroeste SA de CV',
      companyAddress: 'Doctor Aguilar 272',
      balanceMxn: 0,
    });
  });

  test('no imprime un número QaRd incompleto rellenándolo con ceros', () => {
    assert.throws(
      () => attendanceEmployeePrint({ name: 'Martín Villa', number: '3211' }, { companyName: 'Empresa', companyAddress: 'Dirección' }),
      /número QaRd válido/,
    );
  });
});
