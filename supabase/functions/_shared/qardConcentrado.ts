import { construirLibro, estadoDeCuenta, type MovBase } from './qardEtiquetas.ts';

export type Address = { id: string; version: number; progress: number; status: string; calle: string; numero: string; colonia: string; cp: string; municipio: string; estado: string };
export type DocumentMovement = MovBase & { tcb_hash?: string | null };
export type DocumentSource = { qard: string; index: number; name: string; balance: number; principal_id: string; card_id: string | null; start: string; end: string; issued_at?: string; address: Address | null; movements: DocumentMovement[]; after_movements?: DocumentMovement[] };
export type ConcentratedRow = { date: string; concept: string; reference: string; income: number; outgoing: number; balance: number; isTotal?: boolean };
export type StatementItem = { key: string; date: string; concept: string; amount: number; kind: 'entrada' | 'salida'; hash: string | null; reference: string };
export type AddressTrafficLight = { level: 0 | 1 | 2 | 3; step: string; label: string; tone: 'none' | 'declared' | 'liveness' | 'verified'; lock: 'closed' | 'partial' | 'open' };
export const ADDRESS_STEPS = [{ level: 1, label: '1/3 Autodeclarado' }, { level: 2, label: '2/3 Prueba de vida' }, { level: 3, label: '3/3 Comprobante documental' }] as const;
export function addressTrafficLight(progress?: number | null, status?: string | null, changed = false): AddressTrafficLight {
  if (changed) return { level: 0, step: 'Modificado tras emisión', label: '0/3 · Domicilio modificado tras la emisión', tone: 'none', lock: 'closed' };
  const level = (status === 'valid' && progress === 3 ? 3 : Math.max(0, Math.min(2, Math.trunc(Number(progress ?? 0))))) as 0 | 1 | 2 | 3;
  if (level === 3) return { level: 3, step: 'Comprobante documental', label: '3/3 · Comprobante documental', tone: 'verified', lock: 'open' };
  if (level === 2) return { level: 2, step: 'Prueba de vida', label: '2/3 · Prueba de vida', tone: 'liveness', lock: 'partial' };
  if (level === 1) return { level: 1, step: 'Autodeclarado', label: '1/3 · Autodeclarado', tone: 'declared', lock: 'closed' };
  return { level: 0, step: 'Sin domicilio', label: '0/3 · Sin domicilio registrado', tone: 'none', lock: 'closed' };
}
const cents = (n: number) => Math.round(Number(n) * 100);
export const money = (n: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n);
export function calendarDay(iso: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Hermosillo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
}
export function printDate(iso: string) {
  const parts = new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Hermosillo', day: '2-digit', month: 'short', year: 'numeric' }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find(p => p.type === type)?.value.replace('.', '') ?? '';
  return `${get('day')}/${get('month')}/${get('year')}`;
}
const MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'] as const;
const MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const;
export function recentCalendarMonths(nowIso: string = new Date().toISOString(), count = 12): { value: string; label: string }[] {
  const [yearStr, monthStr] = calendarDay(nowIso).split('-');
  let y = Number(yearStr), m = Number(monthStr);
  const out: { value: string; label: string }[] = [];
  for (let i = 0; i < count; i++) {
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const value = `${y}-${String(m).padStart(2, '0')}`;
    out.push({ value, label: `${MONTH_NAMES[m - 1]} ${y} (01/${MONTH_SHORT[m - 1]} - ${String(lastDay).padStart(2, '0')}/${MONTH_SHORT[m - 1]})` });
    m -= 1;
    if (m < 1) { m = 12; y -= 1; }
  }
  return out;
}
/** Never derive a counterparty card from a folio, a phone, a name or a last-four suffix. */
export function referenceFor(m: MovBase | undefined): string {
  const md = m?.metadata ?? {};
  for (const key of ['counterparty_qard', 'qard_origen', 'qard_destino', 'origen', 'destino']) {
    const value = md[key];
    if (typeof value === 'string' && /^\d{16}$/.test(value)) return value.slice(-9);
  }
  return '';
}
export function compactConcept(type: string, incoming: boolean): string {
  if (/devolucion|reembolso|refund/.test(type)) return 'Devolución';
  if (/comision/.test(type)) return 'Comisión';
  if (/recarga/.test(type)) return 'Recarga';
  if (/cobro/.test(type)) return incoming ? 'Cobro' : 'Pago';
  if (/pago/.test(type)) return 'Pago';
  if (/bono/.test(type)) return 'Bono';
  if (/retiro/.test(type)) return 'Retiro';
  return 'Transferencia';
}

function extractEntries(source: DocumentSource, movements: DocumentMovement[]) {
  if (source.index === 10) {
    return movements.filter(m => typeof m.metadata?.bolsillo_id === 'string').map(m => {
      const amount = -Number(m.monto_mxn);
      return { key: m.id, date: m.created_at, amount, type: 'transferencia', label: amount >= 0 ? 'Depósito a ahorro' : 'Retorno a Cuenta 00', reference: source.qard.slice(0, 14).concat('00').slice(-9), hash: m.tcb_hash ?? null };
    });
  }
  if (source.index >= 2 && source.index <= 6) {
    return movements.filter(m => m.sub_qr_id === source.card_id && (m.ambito === 'bonos' || m.metadata?.bolsa === 'bono')).map(m => {
      const amount = m.direccion === 'entrada' || m.tipo === 'bono_recibido' ? Math.abs(Number(m.monto_mxn)) : -Math.abs(Number(m.monto_mxn));
      const label = m.tipo === 'bono_recibido' ? 'Bono recibido' : m.tipo === 'bono_pago' ? 'Pago en comercio' : compactConcept(m.tipo, amount > 0);
      return { key: m.id, date: m.created_at, amount, type: m.tipo, label, reference: referenceFor(m), hash: m.tcb_hash ?? null };
    });
  }
  const raw = new Map(movements.map(m => [m.id, m]));
  const rows = estadoDeCuenta(construirLibro(movements, source.principal_id), source.index === 0 ? 'eje' : source.index === 1 ? 'cobros' : 'sub_qr', Number(source.balance), source.card_id);
  return rows.map(f => {
    const m = raw.get(f.r.key) ?? movements.find(m => f.r.key.startsWith(m.id));
    return { key: f.r.key, date: f.r.created_at, amount: f.monto, type: f.r.esComision ? 'comision' : m?.tipo ?? 'transferencia', label: f.r.etiqueta, reference: referenceFor(m), hash: f.r.esComision ? null : (m?.tcb_hash ?? null) };
  });
}

export function concentratedStatement(source: DocumentSource) {
  const entries = extractEntries(source, source.movements);
  const afterEntries = source.after_movements?.length ? extractEntries(source, source.after_movements) : [];
  entries.sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  const final = cents(source.balance) - afterEntries.reduce((n, e) => n + cents(e.amount), 0);
  const initial = final - entries.reduce((n, e) => n + cents(e.amount), 0);
  let running = initial, income = 0, outgoing = 0;
  const grouped = new Map<string, { date: string; concept: string; reference: string; inCents: number; outCents: number }>();
  for (const e of entries) {
    const value = cents(e.amount), concept = compactConcept(e.type, value > 0);
    const key = `${calendarDay(e.date)}|${concept}|${e.reference}`;
    const row = grouped.get(key) ?? { date: e.date, concept, reference: e.reference, inCents: 0, outCents: 0 };
    if (value > 0) { row.inCents += value; income += value; } else { row.outCents -= value; outgoing -= value; }
    grouped.set(key, row);
  }
  const rows: ConcentratedRow[] = [{ date: source.start, concept: 'Saldo Inicial', reference: '', income: 0, outgoing: 0, balance: initial / 100 }];
  for (const row of grouped.values()) {
    running += row.inCents - row.outCents;
    rows.push({ date: row.date, concept: row.concept, reference: row.reference, income: row.inCents / 100, outgoing: row.outCents / 100, balance: running / 100 });
  }
  rows.push({ date: source.end, concept: 'Saldo Final', reference: '', income: income / 100, outgoing: outgoing / 100, balance: final / 100, isTotal: true });
  const items: StatementItem[] = [...entries].reverse().map(e => ({
    key: e.key, date: e.date, concept: e.label, amount: e.amount, kind: e.amount >= 0 ? 'entrada' : 'salida', hash: e.hash, reference: e.reference,
  }));
  return { rows, items, initial: initial / 100, income: income / 100, outgoing: outgoing / 100, final: final / 100, reconciled: running === final };
}

/** Trusted evidence only; a browser selfie or GPS fix is not a verified event. */
export type PresenceEvent = { time: string; trusted: boolean; distance: number; accuracy: number; lifeHash: string; receipt: string };
export function presenceProgress(events: PresenceEvent[], now: string): number {
  const end = new Date(now).getTime();
  const valid = events.filter(e => e.trusted && e.lifeHash && e.receipt && e.distance <= 100 && e.distance >= 0 && e.accuracy > 0 && e.accuracy <= 100 && new Date(e.time).getTime() <= end && new Date(e.time).getTime() >= end - 7 * 86400000)
    .sort((a, b) => a.time.localeCompare(b.time));
  const days = new Set<string>(), lives = new Set<string>(), receipts = new Set<string>();
  const unique = valid.filter(e => {
    const day = calendarDay(e.time);
    if (days.has(day) || lives.has(e.lifeHash) || receipts.has(e.receipt)) return false;
    days.add(day); lives.add(e.lifeHash); receipts.add(e.receipt); return true;
  });
  const first = unique[0];
  if (!first) return 0;
  if (unique.length >= 3 && new Date(unique[unique.length - 1].time).getTime() - new Date(first.time).getTime() >= 86400000) return 3;
  return Math.min(2, unique.length);
}