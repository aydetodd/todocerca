import { describe, test } from 'node:test';
import { strict as assert } from 'node:assert';
import type { AttendanceEmployee } from './attendance';
import { attendanceEmployeesInRange, validateAttendancePrintRange } from './attendancePrint';

const employee = (suffix: number, axis = 24, name = `Empleado ${suffix}`): AttendanceEmployee => ({
  id: `${axis}-${suffix}`,
  name,
  position: 'Operador',
  department: 'Producción',
  shift_id: null,
  status: 'active',
  enabled: suffix % 2 === 0,
  created_at: '2026-12-15T00:00:00Z',
  card_number: `522601800000${axis}${suffix}`,
  sub_index: suffix,
});

describe('Rango de impresión de tarjetas de asistencia', () => {
  test('del 11 al 14 selecciona exactamente cuatro empleados distintos', () => {
    const selected = attendanceEmployeesInRange([employee(10), employee(11), employee(12), employee(13), employee(14), employee(15)], '11', '14');
    assert.deepEqual(selected.map(item => item.sub_index), [11, 12, 13, 14]);
  });

  test('incluye una tarjeta apagada que sigue activa y excluye una archivada', () => {
    const archived = { ...employee(12), status: 'pending_activation' as const };
    const selected = attendanceEmployeesInRange([employee(11), archived, employee(13)], '11', '13');
    assert.deepEqual(selected.map(item => item.sub_index), [11, 13]);
    assert.equal(selected[0].enabled, false);
  });

  test('un rango mayor no se corta en cuatro y ordena por número de QaRd', () => {
    const selected = attendanceEmployeesInRange([employee(12), employee(11), employee(13), employee(14), employee(15)], '11', '15');
    assert.equal(selected.length, 5);
    assert.deepEqual(selected.map(item => item.sub_index), [11, 12, 13, 14, 15]);
  });

  test('si hay varias Cuentas Eje incluye las terminaciones elegidas de cada una', () => {
    const selected = attendanceEmployeesInRange([employee(11, 24), employee(11, 25), employee(12, 24)], '11', '11');
    assert.deepEqual(selected.map(item => item.card_number), ['5226018000002411', '5226018000002511']);
  });

  test('rechaza rangos invertidos, incompletos o fuera de 11–99', () => {
    assert.throws(() => validateAttendancePrintRange('14', '11'), /inicial no puede ser mayor/);
    assert.throws(() => validateAttendancePrintRange('', '14'), /Escribe las dos/);
    assert.throws(() => validateAttendancePrintRange('10', '14'), /entre 11 y 99/);
  });
});
