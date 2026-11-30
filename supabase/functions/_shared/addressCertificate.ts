export type AddressRecord = {
  id: string;
  owner_id?: string;
  qard_number?: string;
  version: number;
  progress: number;
  status: string;
  calle: string;
  numero: string;
  colonia: string;
  cp: string;
  municipio: string;
  estado: string;
  verified_at?: string | null;
  address_declared_at?: string | null;
  liveness_approved_at?: string | null;
  inheritance_source_qard?: string | null;
  inheritance_source_card_id?: string | null;
  inherited_from_version?: number | null;
  is_30x30_protocol?: boolean;
  protocol_started_at?: string | null;
  days_completed_30x30?: number;
  witnesses_validated_30x30?: number;
  witnesses_required?: number;
  days_required?: number;
};

export type AddressFields = Pick<AddressRecord, 'calle' | 'numero' | 'colonia' | 'cp' | 'municipio' | 'estado'>;

export type AddressCertificateSource = {
  card_id: string | null;
  qard_number: string;
  sub_index: number;
  is_principal: boolean;
  holder_name: string;
  issued_at: string;
  address: AddressRecord;
};

export type PublicAddressVerification = {
  found: boolean;
  issued_at?: string;
  verification_level?: number;
  current_level?: number;
  hash_sha256?: string;
  verification_token?: string;
  municipio?: string;
  estado?: string;
  is_inherited?: boolean;
  is_30x30_protocol?: boolean;
  days_remaining_30x30?: number | null;
  days_completed_30x30?: number;
  witnesses_validated_30x30?: number;
  address_changed?: boolean;
};

export const CERTIFICATE_STAGES = [
  { level: 1 as const, label: '1/3 · Autodeclarado' },
  { level: 2 as const, label: '2/3 · Identidad Biométrica' },
  { level: 3 as const, label: '3/3 · Testigo Virtual 3x3' },
] as const;

export const WARNING_30X30 =
  'Al cambiar de domicilio, pierdes la validación de testigos heredada. Para revalidar este nuevo domicilio, se requerirá el protocolo estricto de 30x30.';

export type CertificateLevelInfo = {
  level: 0 | 1 | 2 | 3;
  summary: string;
  isInherited: boolean;
  is30x30: boolean;
  daysCompleted: number;
  daysRemaining: number;
  witnessesValidated: number;
  strictBadge: string | null;
  counterLabel: string | null;
};

export function computeCertificateLevel(address?: Partial<AddressRecord> | null): 0 | 1 | 2 | 3 {
  if (!address) return 0;
  if (address.status === 'valid' && Number(address.progress) === 3) return 3;
  const p = Math.trunc(Number(address.progress ?? 0));
  if (p >= 2) return 2;
  if (p >= 1) return 1;
  return 0;
}

export function describeCertificateLevel(
  address?: Partial<AddressRecord> | null,
  isPrincipal = false,
): CertificateLevelInfo {
  const level = computeCertificateLevel(address);
  const isInherited = !isPrincipal && Boolean(address?.inheritance_source_qard || address?.inheritance_source_card_id);
  const is30x30 = !isPrincipal && Boolean(address?.is_30x30_protocol) && level < 3;
  const daysCompleted = Math.max(0, Math.min(30, Math.trunc(Number(address?.days_completed_30x30 ?? 0))));
  const daysRemaining = is30x30 ? Math.max(0, 30 - daysCompleted) : 0;
  const witnessesValidated = Math.max(0, Math.min(30, Math.trunc(Number(address?.witnesses_validated_30x30 ?? 0))));

  let summary = '0/3 · Sin domicilio registrado';
  if (level === 3) {
    summary = '3/3 · Domicilio Verificado';
  } else if (level === 2) {
    summary = isPrincipal
      ? '2/3 · Identidad Biométrica'
      : '2/3 · Identidad Biométrica (Pendiente de Testigos)';
  } else if (level === 1) {
    summary = is30x30
      ? '1/3 · Autodeclarado (En validación estricta)'
      : '1/3 · Autodeclarado';
  }

  return {
    level,
    summary,
    isInherited,
    is30x30,
    daysCompleted,
    daysRemaining,
    witnessesValidated,
    strictBadge: is30x30 ? `En validación estricta (${daysCompleted}/30 días)` : null,
    counterLabel: is30x30 ? `Día ${daysCompleted} de 30 · ${witnessesValidated} testigos de 30 validados` : null,
  };
}

export function addressFieldsDiffer(prev: AddressFields | null | undefined, next: AddressFields): boolean {
  if (!prev) return true;
  const norm = (s: string | undefined) => (s ?? '').trim();
  return (
    norm(prev.calle) !== norm(next.calle) ||
    norm(prev.numero) !== norm(next.numero) ||
    norm(prev.colonia) !== norm(next.colonia) ||
    norm(prev.cp) !== norm(next.cp) ||
    norm(prev.municipio) !== norm(next.municipio) ||
    norm(prev.estado) !== norm(next.estado)
  );
}

/** Child card changing an inherited or >=2/3 address (or already in 30x30) triggers strict 30x30. */
export function willTrigger30x30(
  prev: Partial<AddressRecord> | null | undefined,
  qardNumber: string,
  next: AddressFields,
): boolean {
  const clean = qardNumber.replace(/\D/g, '');
  if (clean.endsWith('00')) return false;
  if (!prev || !prev.calle) return false;
  if (!addressFieldsDiffer(prev as AddressFields, next)) return false;
  return (
    Number(prev.progress ?? 0) >= 2 ||
    Boolean(prev.is_30x30_protocol) ||
    Boolean(prev.inheritance_source_qard) ||
    Boolean(prev.inheritance_source_card_id)
  );
}

export function formatFullAddress(a: AddressFields): string {
  return `${a.calle.trim()} ${a.numero.trim()}, Col. ${a.colonia.trim()}, C.P. ${a.cp.trim()}, ${a.municipio.trim()}, ${a.estado.trim()}`;
}

export function formatCertificateDate(iso: string): string {
  const parts = new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Hermosillo',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? '';
  return `${get('day')} de ${get('month')} de ${get('year')}`;
}

export function containsForbiddenFinancialText(text: string): boolean {
  if (/\$\s*\d/.test(text)) return true;
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text)) return true;
  if (/\b(saldo|movimientos|entradas|salidas|cvv)\b/i.test(text)) return true;
  return false;
}