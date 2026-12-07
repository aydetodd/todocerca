import { readSheet } from 'read-excel-file/browser';
import { employeeSchema, type AttendanceShift } from './attendance';

export type EmployeeImportRow = {
  name: string;
  rfc: string;
  position: string;
  department: string;
  shift_id: string;
  personal_number: string;
};

type Column = 'name' | 'rfc' | 'position' | 'department' | 'shift' | 'personal_number';

const aliases: Record<Column, string[]> = {
  name: ['nombre', 'nombre completo', 'empleado'],
  rfc: ['rfc', 'rfc del empleado'],
  position: ['puesto', 'puesto del empleado'],
  department: ['departamento', 'depto', 'area'],
  shift: ['turno', 'nombre del turno'],
  personal_number: ['qard personal 00', 'qard personal', 'qard', 'numero qard', 'numero qard personal 00', 'tarjeta'],
};

const normalizeHeader = (value: unknown) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .toLowerCase()
  .replace(/[_-]+/g, ' ')
  .replace(/\s+/g, ' ');

export function parseAttendanceCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '');
  const firstLine = source.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell.length === 0) {
      quoted = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (quoted) throw new Error('El CSV tiene una comilla sin cerrar.');
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter(cells => cells.some(value => value.trim() !== ''));
}

export function prepareEmployeeImport(rows: unknown[][], shifts: AttendanceShift[]) {
  if (rows.length < 2) throw new Error('El archivo necesita encabezados y al menos un empleado.');
  if (rows.length > 1001) throw new Error('Importa hasta 1,000 empleados por archivo.');

  const headers = (rows[0] ?? []).map(normalizeHeader);
  const columns = {} as Record<Column, number>;
  for (const key of Object.keys(aliases) as Column[]) {
    columns[key] = headers.findIndex(header => aliases[key].includes(header));
  }
  const missing = (['name', 'rfc', 'position', 'department'] as Column[]).filter(key => columns[key] < 0);
  if (missing.length) {
    throw new Error('Faltan encabezados obligatorios: Nombre completo, RFC, Puesto y Departamento.');
  }

  const employees: EmployeeImportRow[] = [];
  const errors: string[] = [];
  const seenRfcs = new Set<string>();
  const seenCards = new Set<string>();

  rows.slice(1).forEach((source, index) => {
    const line = index + 2;
    if (!source.some(value => String(value ?? '').trim())) return;
    const value = (column: Column) => columns[column] >= 0 ? String(source[columns[column]] ?? '').trim() : '';
    const shiftName = value('shift');
    const shift = shifts.find(item => item.name.trim().toLocaleLowerCase('es-MX') === shiftName.toLocaleLowerCase('es-MX'));
    const draft: EmployeeImportRow = {
      name: value('name'),
      rfc: value('rfc').toUpperCase().replace(/\s+/g, ''),
      position: value('position'),
      department: value('department'),
      shift_id: shift?.id ?? '',
      personal_number: value('personal_number').replace(/\D/g, ''),
    };
    const parsed = employeeSchema.safeParse(draft);
    if (!parsed.success) {
      errors.push(`Fila ${line}: ${parsed.error.issues[0]?.message ?? 'Datos incompletos'}.`);
      return;
    }
    if (shiftName && !shift) {
      errors.push(`Fila ${line}: el turno «${shiftName}» no existe.`);
      return;
    }
    if (seenRfcs.has(draft.rfc)) {
      errors.push(`Fila ${line}: el RFC ${draft.rfc} se repite en el archivo.`);
      return;
    }
    if (draft.personal_number && seenCards.has(draft.personal_number)) {
      errors.push(`Fila ${line}: la QaRd Personal se repite en el archivo.`);
      return;
    }
    seenRfcs.add(draft.rfc);
    if (draft.personal_number) seenCards.add(draft.personal_number);
    employees.push(parsed.data);
  });

  if (!employees.length && !errors.length) errors.push('El archivo no contiene empleados.');
  return { employees, errors };
}

export async function readEmployeeImport(file: File, shifts: AttendanceShift[]) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv')) return prepareEmployeeImport(parseAttendanceCsv(await file.text()), shifts);
  if (name.endsWith('.xlsx')) {
    const sheet = await readSheet(file);
    return prepareEmployeeImport(sheet.map(row => row.map(value => value ?? '')), shifts);
  }
  throw new Error('Elige un archivo Excel .xlsx o CSV.');
}
