import type { PayrollRow } from './attendance';

/** Campos de TodoCerca que se pueden leer de la plantilla del cliente. */
export type MirrorField = 'name' | 'rfc' | 'position' | 'department' | 'shift' | 'personal_number';
export type MirrorMapping = Partial<Record<MirrorField, number>>;

export const MIRROR_FIELD_LABELS: Record<MirrorField, string> = {
  name: 'Nombre completo', rfc: 'RFC', position: 'Puesto', department: 'Departamento', shift: 'Turno', personal_number: 'QaRd Personal',
};
export const MIRROR_REQUIRED: MirrorField[] = ['name', 'rfc', 'position', 'department'];

/** Columnas que TodoCerca agrega al final del archivo del cliente, en este orden. */
export const MIRROR_EXTRA_COLUMNS = ['Número de QaRd', 'Link de Código QR', 'Horas Trabajadas', 'Saldo Banco de Tiempo (min)', 'Retardos', 'Faltas', 'Clasificación de Día'];

export const normalizeHeader = (value: unknown) => String(value ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
  .replace(/[_\-.:#/]+/g, ' ').replace(/\s+/g, ' ').trim();

const exact: Record<MirrorField, string[]> = {
  name: ['nombre', 'nombre completo', 'empleado', 'colaborador', 'trabajador', 'nombre del empleado', 'nombre empleado', 'nombre y apellidos', 'nombre completo del empleado'],
  rfc: ['rfc', 'rfc del empleado', 'r f c', 'registro federal de contribuyentes'],
  position: ['puesto', 'puesto del empleado', 'cargo', 'posicion', 'categoria', 'ocupacion', 'funcion'],
  department: ['departamento', 'depto', 'dpto', 'area', 'seccion', 'centro de costos', 'gerencia'],
  shift: ['turno', 'nombre del turno', 'horario', 'jornada'],
  personal_number: ['qard personal 00', 'qard personal', 'qard', 'numero qard', 'numero qard personal 00', 'tarjeta'],
};
// Palabras que, contenidas en el encabezado, delatan el campo (ej. «Nombre del colaborador»).
const contains: Record<MirrorField, string[]> = {
  rfc: ['rfc'], personal_number: ['qard'], shift: ['turno'], department: ['depto', 'departamento', 'area'], position: ['puesto', 'cargo'], name: ['nombre', 'empleado', 'colaborador'],
};
const order: MirrorField[] = ['rfc', 'personal_number', 'shift', 'department', 'position', 'name'];

/** Adivina qué columna del cliente corresponde a cada campo de TodoCerca, sin exigir nombres fijos. */
export function detectMirrorMapping(headers: unknown[]): MirrorMapping {
  const normalized = headers.map(normalizeHeader);
  const mapping: MirrorMapping = {};
  const used = new Set<number>();
  const take = (field: MirrorField, index: number) => { if (index >= 0 && !used.has(index) && mapping[field] === undefined) { mapping[field] = index; used.add(index); } };
  for (const field of order) take(field, normalized.findIndex((h, i) => !used.has(i) && exact[field].includes(h)));
  for (const field of order) take(field, normalized.findIndex((h, i) => !used.has(i) && h !== '' && contains[field].some(word => h.split(' ').includes(word) || h.includes(word))));
  return mapping;
}

/** Encabezados únicos (los repetidos reciben « (2)») para guardar cada fila como objeto. */
export function uniqueHeaders(headers: unknown[]) {
  const seen = new Map<string, number>();
  return headers.map((value, index) => {
    const base = String(value ?? '').trim() || `Columna ${index + 1}`;
    const count = (seen.get(base) ?? 0) + 1; seen.set(base, count);
    return count === 1 ? base : `${base} (${count})`;
  });
}

export type MirrorEmployee = { id: string; name: string; rfc: string; position: string; department: string; shift: string | null; number: string | null; source: Record<string, string> | null };
export type MirrorPage = { headers: string[] | null; mapping: MirrorMapping | null; employees: MirrorEmployee[] };

export const DEFAULT_MIRROR_HEADERS = ['Nombre completo', 'RFC', 'Puesto', 'Departamento', 'Turno'];
export const DEFAULT_MIRROR_MAPPING: MirrorMapping = { name: 0, rfc: 1, position: 2, department: 3, shift: 4 };

export const attendanceQrLink = (number: string | null, origin = 'https://todocerca.mx') => number ? `${origin}/gafete-qr/${number.replace(/\D/g, '')}` : '';

/**
 * Formato Espejo: las columnas del cliente en su mismo orden y al final las de TodoCerca.
 * Un renglón por empleado con el resumen del periodo consultado.
 */
export function buildMirrorTable(page: MirrorPage, rows: PayrollRow[], missing: { employeeId: string }[], employeeIds?: Set<string>) {
  const headers = page.headers?.length ? page.headers : DEFAULT_MIRROR_HEADERS;
  const mapping = page.headers?.length ? (page.mapping ?? {}) : DEFAULT_MIRROR_MAPPING;
  const fieldAt = new Map<number, MirrorField>(Object.entries(mapping).map(([field, index]) => [Number(index), field as MirrorField]));
  const body = page.employees.filter(e => !employeeIds || employeeIds.has(e.id)).map(employee => {
    const own = rows.filter(r => r.employeeId === employee.id);
    const original = headers.map((header, index) => {
      if (employee.source && header in employee.source) return employee.source[header] ?? '';
      const field = fieldAt.get(index);
      if (!field) return '';
      return field === 'shift' ? employee.shift ?? '' : field === 'personal_number' ? '' : String(employee[field] ?? '');
    });
    const seconds = own.reduce((total, r) => total + (r.workSeconds ?? (r.hours == null ? 0 : Math.round(r.hours * 3600))), 0);
    const balance = [...own].reverse().find(r => r.timeBalanceMinutes != null)?.timeBalanceMinutes ?? '';
    const classes = Array.from(new Set(own.map(r => r.dayClassification ?? 'Sin clasificar'))).join('; ');
    const hhmmss = [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    return [...original, employee.number ?? '', attendanceQrLink(employee.number), hhmmss, balance, own.filter(r => (r.late ?? 0) > 0).length, missing.filter(m => m.employeeId === employee.id).length, classes] as (string | number)[];
  });
  return { headers: [...headers, ...MIRROR_EXTRA_COLUMNS], body, originalCount: headers.length };
}
