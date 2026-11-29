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

test('PDF privado omite Hermosillo, quita encabezado de resumen y pone totales en fila Saldo Final', () => {
  const drawn: string[] = [];
  const mockCanvas = {
    setTextColor: () => {}, setDrawColor: () => {}, setFillColor: () => {}, setFont: () => {}, setFontSize: () => {},
    rect: () => {}, line: () => {}, addImage: () => {},
    splitTextToSize: (t: string) => [t],
    text: (t: string | string[]) => { drawn.push(Array.isArray(t) ? t.join(' ') : t); },
  };
  const source: DocumentSource = {
    qard: '5226030000000100', index: 0, name: 'MARTIN ALBERTO VILLA ANCHETA', balance: 1875,
    principal_id: 'p', card_id: 'p', start: '2026-11-01T07:00:00Z', end: '2026-12-01T06:59:59Z', issued_at: '2026-11-29T01:03:00Z',
    address: { id: 'a1', version: 1, progress: 1, status: 'pending', calle: 'Monte de los olivos', numero: '1503', colonia: 'Luis Donaldo Colosio', cp: '85053', municipio: 'Cajeme', estado: 'Sonora' },
    movements: [
      { id: '1', tipo: 'transferencia_p2p_in', monto_mxn: 3402.44, descripcion: null, sub_qr_id: null, created_at: '2026-11-15T18:00:00Z' },
      { id: '2', tipo: 'cobro_comercio', monto_mxn: -4214.5, descripcion: null, sub_qr_id: null, created_at: '2026-11-27T18:00:00Z' },
    ],
  };
  renderConcentratedPdf(mockCanvas, source, 'a'.repeat(192), 'data:image/png;base64,');
  const full = drawn.join(' | ');
  assert.doesNotMatch(full, /Hermosillo/i);
  assert.match(full, /Periodo: 01\/nov\/2026 - 30\/nov\/2026/);
  assert.match(full, /Emisión: 28\/nov\/2026/);
  assert.equal(drawn.filter(t => t === 'Saldo Inicial').length, 1);
  assert.equal(drawn.filter(t => t === 'Saldo Final').length, 1);
  assert.equal(drawn.filter(t => t === 'Entradas').length, 1);
  assert.equal(drawn.filter(t => t === 'Salidas').length, 1);
  assert.match(full, /30\/nov\/2026 \| Saldo Final \| - \| \$3,402\.44 \| -\$4,214\.50 \| \$1,875\.00/);
});

test('constancia pública PDF nunca incluye nombre, dirección, tarjeta, saldo ni Hermosillo', () => {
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
  assert.doesNotMatch(full, /5226030000000100|Saldo Inicial|\$\d|Hermosillo/i);
});