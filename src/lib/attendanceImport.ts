import { readSheet } from 'read-excel-file/browser';
import { employeeSchema, type AttendanceShift } from './attendance';
import { detectMirrorMapping, MIRROR_FIELD_LABELS, MIRROR_REQUIRED, uniqueHeaders, type MirrorField, type MirrorMapping } from './attendanceMirror';

export type EmployeeImportRow = {
  name: string;
  rfc: string;
  position: string;
  department: string;
  shift_id: string;
  personal_number: string;
};

type Column = MirrorField;

export type EmployeeImportSource = { rfc: string; values: Record<string, string> };
export type EmployeeImportTemplate = { headers: string[]; mapping: MirrorMapping; sources: EmployeeImportSource[] };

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

const REPORT_HEADERS = ['hora entrada', 'hora salida', 'tipo de registro', 'fecha'];
function isAttendanceReport(headers: string[]) {
  const set = headers.map(h => h.trim().toLocaleLowerCase('es-MX'));
  return REPORT_HEADERS.filter(h => set.includes(h)).length >= 2;
}

export function prepareEmployeeImport(rows: unknown[][], shifts: AttendanceShift[], override?: MirrorMapping) {
  if (rows.length < 2) throw new Error('El archivo necesita encabezados y al menos un empleado.');
  if (rows.length > 1001) throw new Error('Importa hasta 1,000 empleados por archivo.');

  // Se memorizan los encabezados exactos del cliente y su orden (Formato Espejo).
  const headers = uniqueHeaders(rows[0] ?? []);
  const mapping: MirrorMapping = override ?? detectMirrorMapping(rows[0] ?? []);
  const columns = {} as Record<Column, number>;
  for (const key of Object.keys(MIRROR_FIELD_LABELS) as Column[]) columns[key] = mapping[key] ?? -1;
  const missing = MIRROR_REQUIRED.filter(key => columns[key] < 0);
  if (missing.length) {
    return { employees: [] as EmployeeImportRow[], errors: [isAttendanceReport(headers) ? `Este archivo es el reporte de asistencia que descargaste de TodoCerca. No trae ${missing.map(k => MIRROR_FIELD_LABELS[k]).join(', ')}, por eso no aparecen en la lista. Sube tu lista de empleados de Recursos Humanos.` : `Tu archivo no tiene columna de ${missing.map(k => MIRROR_FIELD_LABELS[k]).join(', ')}. Agrégala al archivo o elígela en la lista si tiene otro nombre.`], template: { headers, mapping, sources: [] } as EmployeeImportTemplate, missing };
  }
  const sources: EmployeeImportSource[] = [];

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
    sources.push({ rfc: draft.rfc, values: Object.fromEntries(headers.map((header, i) => [header, String(source[i] ?? '').trim()])) });
  });

  if (!employees.length && !errors.length) errors.push('El archivo no contiene empleados.');
  return { employees, errors, template: { headers, mapping, sources } as EmployeeImportTemplate, missing: [] as Column[] };
}

/** Lee las filas crudas del archivo para poder remapear columnas sin volver a subirlo. */
export async function readImportSheet(file: File): Promise<unknown[][]> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv')) return parseAttendanceCsv(await file.text());
  if (name.endsWith('.xlsx')) return (await readSheet(file)).map(row => row.map(value => value ?? ''));
  throw new Error('Elige un archivo Excel .xlsx o CSV.');
}

export async function readEmployeeImport(file: File, shifts: AttendanceShift[]) {
  return prepareEmployeeImport(await readImportSheet(file), shifts);
}
