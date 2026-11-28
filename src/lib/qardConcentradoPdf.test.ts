import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { renderConcentratedPdf } from '../../supabase/functions/_shared/qardConcentradoPdf';
import type { DocumentSource } from '../../supabase/functions/_shared/qardConcentrado';
import { renderPublicVerificationPdf } from './qardPublicPdf';

test('un periodo grande se rechaza sin truncar ni emitir un documento incompleto', async () => {
  const source: DocumentSource = { qard: '5226030000000100', index: 0, name: 'ANA MARÍA LÓPEZ', balance: 37, principal_id: 'p', card_id: 'p', start: '2026-10-01T07:00:00Z', end: '2026-11-23T20:00:00Z', address: null,
    movements: Array.from({ length: 37 }, (_, i) => ({ id: String(i), tipo: 'recarga', monto_mxn: 1, descripcion: null, sub_qr_id: null, created_at: new Date(Date.UTC(2026, 9, i + 1, 17)).toISOString() })) };
  const qr = await QRCode.toDataURL('https://todocerca.mx/verificar/' + 'a'.repeat(64));
  assert.throws(() => renderConcentratedPdf(new jsPDF({ format: 'a4' }), source, 'a'.repeat(192), qr), /supera una página/);
});

test('constancia pública PDF nunca incluye nombre, dirección, tarjeta ni saldo', () => {
  const drawn: string[] = [];
  const mockCanvas = {
    setTextColor: () => {}, setDrawColor: () => {}, setFillColor: () => {}, setFont: () => {}, setFontSize: () => {},
    rect: () => {}, line: () => {},
    splitTextToSize: (t: string) => [t],
    text: (t: string | string[]) => { drawn.push(Array.isArray(t) ? t.join(' ') : t); },
  };
  renderPublicVerificationPdf(mockCanvas, {
    id: 'a'.repeat(64),
    issued_at: '2026-11-28T18:00:00Z',
    pdf_hash: 'b'.repeat(64),
    source_hash: 'c'.repeat(128),
    address_progress: 1,
    address_verified: false,
  });
  const full = drawn.join(' ');
  assert.match(full, /Constancia Pública de Verificación/);
  assert.match(full, /1\/3 · Autodeclarado/);
  assert.match(full, new RegExp('b'.repeat(64)));
  assert.doesNotMatch(full, /5226030000000100|Saldo Inicial|\$\d/);
});