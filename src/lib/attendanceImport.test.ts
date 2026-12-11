import { describe, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { parseAttendanceCsv, prepareEmployeeImport } from './attendanceImport';
import type { AttendanceShift } from './attendance';

const shifts: AttendanceShift[] = [{ id: 'shift-1', name: 'Matutino', start_time: '08:00:00', end_time: '18:00:00', break_start: null, break_end: null, automatic_break: false }];
const header = ['Nombre completo', 'RFC', 'Puesto', 'Departamento', 'Turno', 'QaRd Personal 00'];

describe('Importación de empleados', () => {
  test('lee todos los campos, normaliza RFC y relaciona el turno real', () => {
    const result = prepareEmployeeImport([header, ['Ana López', 'loaa850101ab1', 'Operadora', 'Producción', 'matutino', '']], shifts);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.employees[0], { name: 'Ana López', rfc: 'LOAA850101AB1', position: 'Operadora', department: 'Producción', shift_id: 'shift-1', personal_number: '' });
  });

  test('rechaza vincular tarjetas financieras desde el archivo', () => {
    const result = prepareEmployeeImport([header, ['Ana', 'LOAA850101AB1', 'Operadora', 'Producción', '', '5226030000075400']], shifts);
    assert.equal(result.employees.length, 0);
    assert.equal(result.errors.length, 1);
  });

  test('CSV conserva comas y comillas dentro de un campo', () => {
    const rows = parseAttendanceCsv('Nombre completo,RFC,Puesto,Departamento\r\n"López, Ana","LOAA850101AB1","Operadora ""A""",Producción\r\n');
    assert.equal(rows[1]?.[0], 'López, Ana');
    assert.equal(rows[1]?.[2], 'Operadora "A"');
    assert.equal(rows[1]?.length, 4);
  });

  test('acepta CSV separado por punto y coma', () => {
    const rows = parseAttendanceCsv('Nombre completo;RFC;Puesto;Departamento\nAna;LOAA850101AB1;Operadora;Producción');
    assert.equal(rows[1]?.[3], 'Producción');
  });

  test('rechaza RFC incompleto y turno inexistente con su número de fila', () => {
    const invalid = prepareEmployeeImport([header, ['Ana', 'LOAA850101', 'Operadora', 'Producción', '', '']], shifts);
    assert.equal(invalid.employees.length, 0);
    assert.match(invalid.errors[0] ?? '', /Fila 2:.*RFC/);
    const unknownShift = prepareEmployeeImport([header, ['Ana', 'LOAA850101AB1', 'Operadora', 'Producción', 'Nocturno', '']], shifts);
    assert.match(unknownShift.errors[0] ?? '', /Fila 2:.*turno.*no existe/);
  });

  test('detecta RFC repetido dentro del archivo', () => {
    const result = prepareEmployeeImport([header,
      ['Ana', 'LOAA850101AB1', 'Operadora', 'Producción', '', ''],
      ['Ana Dos', 'loaa850101ab1', 'Supervisora', 'Calidad', '', ''],
    ], shifts);
    assert.equal(result.employees.length, 1);
    assert.match(result.errors[0] ?? '', /Fila 3:.*se repite/);
  });

  test('pide elegir la columna de los campos que no encuentra', () => {
    const result = prepareEmployeeImport([['Nombre', 'Puesto'], ['Ana', 'Operadora']], shifts);
    assert.equal(result.employees.length, 0);
    assert.deepEqual(result.missing, ['rfc', 'department']);
  });

  test('lee la plantilla del cliente con sus propios encabezados y la memoriza', () => {
    const rows = [['No. Nómina', 'Colaborador', 'R.F.C.', 'Cargo', 'Área', 'Horario', 'Banco'], ['77', 'Ana López', 'LOAA850101AB1', 'Operadora', 'Producción', 'Matutino', 'BBVA']];
    const result = prepareEmployeeImport(rows, shifts);
    assert.deepEqual(result.errors, []);
    assert.equal(result.employees[0].name, 'Ana López');
    assert.equal(result.employees[0].department, 'Producción');
    assert.equal(result.employees[0].shift_id, shifts[0].id);
    assert.deepEqual(result.template.headers, rows[0]);
    assert.equal(result.template.sources[0].values['Banco'], 'BBVA');
  });

  test('respeta la columna que elige el administrador', () => {
    const rows = [['A', 'B', 'C', 'D'], ['Ana', 'LOAA850101AB1', 'Operadora', 'Producción']];
    const result = prepareEmployeeImport(rows, shifts, { name: 0, rfc: 1, position: 2, department: 3 });
    assert.equal(result.employees[0].rfc, 'LOAA850101AB1');
  });

  test('limita cada archivo a 1,000 empleados', () => {
    const rows = [header, ...Array.from({ length: 1001 }, (_, index) => [`Empleado ${index}`, 'LOAA850101AB1', 'Operador', 'Planta', '', ''])];
    assert.throws(() => prepareEmployeeImport(rows, shifts), /1,000/);
  });
});
