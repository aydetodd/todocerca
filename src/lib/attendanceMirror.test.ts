import { describe, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { buildMirrorTable, MIRROR_EXTRA_COLUMNS } from './attendanceMirror';

describe('Formato Espejo', () => {
  test('respeta columnas y orden del cliente y agrega las de TodoCerca al final', () => {
    const page = { headers: ['No. Nómina', 'Colaborador', 'R.F.C.', 'Banco'], mapping: { name: 1, rfc: 2 }, employees: [
      { id: 'e1', name: 'Ana', rfc: 'X', position: 'P', department: 'D', shift: null, number: '5226018000002414', source: { 'No. Nómina': '77', Colaborador: 'Ana López', 'R.F.C.': 'LOAA850101AB1', Banco: 'BBVA' } },
    ] };
    const rows = [
      { employeeId: 'e1', name: 'Ana', department: 'D', date: '2026-12-10', entry: '08:20', exit: '17:00', hours: 8, workSeconds: 28800, type: 'Normal', late: 20, overtimeMinutes: 0, dayClassification: 'Día Normal', timeBalanceMinutes: -20 },
      { employeeId: 'e1', name: 'Ana', department: 'D', date: '2026-12-11', entry: '08:00', exit: '17:30', hours: 9, workSeconds: 32400, type: 'Normal', late: 0, overtimeMinutes: 0, dayClassification: 'Día Normal', timeBalanceMinutes: 10 },
    ];
    const table = buildMirrorTable(page, rows as never, [{ employeeId: 'e1' }]);
    assert.deepEqual(table.headers, ['No. Nómina', 'Colaborador', 'R.F.C.', 'Banco', ...MIRROR_EXTRA_COLUMNS]);
    assert.deepEqual(table.body[0], ['77', 'Ana López', 'LOAA850101AB1', 'BBVA', '5226018000002414', 'https://todocerca.mx/gafete-qr/5226018000002414', '17:00:00', 10, 1, 1, 'Día Normal']);
  });

  test('empleados dados de alta a mano llenan las columnas que corresponden', () => {
    const page = { headers: ['Colaborador', 'Área'], mapping: { name: 0, department: 1 }, employees: [
      { id: 'e2', name: 'Luis', rfc: 'R', position: 'P', department: 'Calidad', shift: null, number: null, source: null },
    ] };
    const table = buildMirrorTable(page, [], []);
    assert.deepEqual(table.body[0].slice(0, 2), ['Luis', 'Calidad']);
    assert.equal(table.body[0][3], '');
  });
});
