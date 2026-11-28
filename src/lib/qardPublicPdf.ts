import { jsPDF } from 'jspdf';
import { addressTrafficLight, printDate } from '../../supabase/functions/_shared/qardConcentrado';
import { printPalette } from '../../supabase/functions/_shared/qardConcentradoPdf';

/** Public verification metadata only — never accepts name, address, card number or balance. */
export type PublicVerificationRecord = {
  id: string;
  issued_at: string;
  pdf_hash: string;
  source_hash?: string;
  address_progress?: number;
  address_verified?: boolean;
  address_changed?: boolean;
};

type Canvas = {
  setTextColor(r: number, g: number, b: number): unknown;
  setDrawColor(r: number, g: number, b: number): unknown;
  setFillColor(r: number, g: number, b: number): unknown;
  setFont(font: string, style: string): unknown;
  setFontSize(size: number): unknown;
  text(text: string | string[], x: number, y: number, options?: { align?: 'left' | 'center' | 'right' }): unknown;
  rect(x: number, y: number, width: number, height: number, style?: string): unknown;
  line(x1: number, y1: number, x2: number, y2: number): unknown;
  splitTextToSize(text: string, width: number): string[];
};

export function renderPublicVerificationPdf(doc: Canvas, record: PublicVerificationRecord) {
  const p = printPalette;
  const tl = addressTrafficLight(record.address_progress, record.address_verified ? 'valid' : 'pending', !!record.address_changed);
  const text = (s: string | string[], x: number, y: number, size = 9, bold = false, color: readonly [number, number, number] = p.ink, align: 'left' | 'center' | 'right' = 'left') => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color); doc.text(s, x, y, { align });
  };
  text('TODOCERCA', 15, 24, 20, true, p.blue);
  text('Constancia Pública de Verificación', 195, 22, 13, true, p.ink, 'right');
  text('Sin datos personales · Solo autenticidad e integridad', 195, 29, 8, false, p.muted, 'right');
  doc.setDrawColor(...p.blue); doc.line(15, 34, 195, 34);
  doc.setFillColor(...p.paper); doc.rect(15, 42, 180, 48, 'F'); doc.setFillColor(...p.blue); doc.rect(15, 42, 1.5, 48, 'F');
  text('Autenticidad:', 22, 53, 9.5, true);
  text('Documento emitido y registrado por TodoCerca', 62, 53, 9.5, true, p.green);
  text('Fecha de emisión:', 22, 63, 9.5, true);
  text(`${printDate(record.issued_at)} · Hermosillo`, 62, 63, 9.5);
  text('Semáforo domicilio:', 22, 73, 9.5, true);
  text(tl.label, 62, 73, 9.5, true, tl.level === 3 ? p.green : p.muted);
  text('Escala:', 22, 82, 8, false, p.muted);
  text('1/3 Autodeclarado · 2/3 Prueba de vida · 3/3 Comprobante documental', 62, 82, 8, false, p.muted);
  text('Integridad criptográfica', 15, 106, 11, true, p.ink);
  text('Código de verificación:', 15, 116, 8.5, true);
  doc.setFont('courier', 'normal'); doc.setFontSize(8); doc.setTextColor(...p.ink);
  doc.text(record.id, 15, 122);
  text('Huella SHA-256 del PDF emitido:', 15, 134, 8.5, true);
  doc.setFont('courier', 'normal'); doc.setFontSize(8); doc.setTextColor(...p.ink);
  doc.text(record.pdf_hash, 15, 140);
  if (record.source_hash) {
    text('Sello SHA-512 de la fuente:', 15, 152, 8.5, true);
    doc.setFont('courier', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...p.ink);
    doc.text(record.source_hash.match(/.{1,78}/g) ?? [record.source_hash], 15, 158);
  }
  doc.setDrawColor(...p.line); doc.line(15, 250, 195, 250);
  const note = doc.splitTextToSize('Esta constancia pública no incluye nombre, dirección, número de tarjeta ni saldo. Para validar que un archivo PDF no fue alterado, compruébalo en https://todocerca.mx/verificar/' + record.id, 180);
  text(note, 15, 258, 8, false, p.muted);
}

export function downloadPublicVerificationPdf(record: PublicVerificationRecord) {
  const doc = new jsPDF({ format: 'a4', unit: 'mm', orientation: 'portrait' });
  renderPublicVerificationPdf(doc, record);
  doc.setProperties({ title: 'Constancia Pública de Verificación · TodoCerca', subject: 'Verificación pública sin datos personales', author: 'TodoCerca', keywords: record.id });
  doc.save(`TodoCerca-Verificacion-${record.id.slice(0, 8)}.pdf`);
}