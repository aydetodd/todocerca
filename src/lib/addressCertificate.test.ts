import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  containsForbiddenFinancialText,
  describeCertificateLevel,
  formatCertificateDate,
  willTrigger30x30,
  type AddressCertificateSource,
  type AddressRecord,
} from '../../supabase/functions/_shared/addressCertificate';
import { renderAddressCertificatePdf } from '../../supabase/functions/_shared/addressCertificatePdf';

const baseAddress: AddressRecord = {
  id: '00000000-0000-0000-0000-000000000001',
  version: 1,
  progress: 3,
  status: 'valid',
  calle: 'Blvd. Rodolfo Elías Calles',
  numero: '1425-B',
  colonia: 'Centro Urbano',
  cp: '85000',
  municipio: 'Cajeme',
  estado: 'Sonora',
};

test('etiqueta correctamente Principal 3/3, Sub-QR heredada 2/3 y Sub-QR en protocolo 30x30', () => {
  const principal = describeCertificateLevel(baseAddress, true);
  assert.equal(principal.level, 3);
  assert.equal(principal.summary, '3/3 · Domicilio Verificado');
  assert.equal(principal.is30x30, false);

  const inherited = describeCertificateLevel(
    { ...baseAddress, progress: 2, status: 'pending', inheritance_source_qard: '5200260100000000' },
    false,
  );
  assert.equal(inherited.level, 2);
  assert.equal(inherited.isInherited, true);
  assert.equal(inherited.summary, '2/3 · Identidad Biométrica (Pendiente de Testigos)');

  const strict = describeCertificateLevel(
    {
      ...baseAddress,
      progress: 1,
      status: 'pending',
      is_30x30_protocol: true,
      days_completed_30x30: 8,
      witnesses_validated_30x30: 7,
    },
    false,
  );
  assert.equal(strict.level, 1);
  assert.equal(strict.is30x30, true);
  assert.equal(strict.daysRemaining, 22);
  assert.equal(strict.summary, '1/3 · Autodeclarado (En validación estricta)');
  assert.equal(strict.strictBadge, 'En validación estricta (8/30 días)');
  assert.equal(strict.counterLabel, 'Día 8 de 30 · 7 testigos de 30 validados');
});

test('aplica regla de fricción 30x30 solo a tarjetas hijas con nivel heredado o >=2 y nunca a la Principal 00', () => {
  const changedAddr = { ...baseAddress, calle: 'Av. Miguel Alemán', numero: '900' };

  assert.equal(willTrigger30x30(baseAddress, '5200260100000000', changedAddr), false);

  const inheritedChild = { ...baseAddress, progress: 2, status: 'pending', inheritance_source_qard: '5200260100000000' };
  assert.equal(willTrigger30x30(inheritedChild, '5200260100000011', changedAddr), true);
  assert.equal(willTrigger30x30(inheritedChild, '5200260100000001', changedAddr), true);
  assert.equal(willTrigger30x30(inheritedChild, '5200260100000002', changedAddr), true);
  assert.equal(willTrigger30x30(inheritedChild, '5200260100000010', changedAddr), true);

  assert.equal(willTrigger30x30(inheritedChild, '5200260100000011', baseAddress), false);

  const unverifiedChild = { ...baseAddress, progress: 1, status: 'pending' };
  assert.equal(willTrigger30x30(unverifiedChild, '5200260100000011', changedAddr), false);
});

test('no imprime Hermosillo en la fecha del certificado', () => {
  const formatted = formatCertificateDate('2026-11-30T23:00:00.000Z');
  assert.ok(formatted.includes('2026'));
  assert.ok(!formatted.toLowerCase().includes('hermosillo'));
});

test('genera PDF formal sin datos financieros, sin número de tarjeta y rechaza nivel 0/3', async () => {
  const token = 'a'.repeat(64);
  const qr = await QRCode.toDataURL(`https://todocerca.mx/verificar/domicilio/${token}`);
  const source: AddressCertificateSource = {
    card_id: null,
    qard_number: '5200260100000000',
    sub_index: 0,
    is_principal: true,
    holder_name: 'Martín Morales',
    issued_at: '2026-11-30T23:00:00.000Z',
    address: baseAddress,
  };

  const doc = new jsPDF({ format: 'a4', unit: 'mm', orientation: 'portrait' });
  renderAddressCertificatePdf(doc, source, token, qr);
  const bytes = new Uint8Array(doc.output('arraybuffer'));
  const text = new TextDecoder('latin1').decode(bytes);
  assert.equal(text.startsWith('%PDF-'), true);
  assert.ok(!text.includes('5200260100000000'));
  assert.ok(!text.includes('5200 2601'));
  assert.equal(containsForbiddenFinancialText('Martín Morales Blvd. Rodolfo Elías Calles 1425-B'), false);
  assert.equal(containsForbiddenFinancialText('Saldo $500.00'), true);
  assert.equal(containsForbiddenFinancialText('Tarjeta 5200 2601 0000 0000'), true);

  const docZero = new jsPDF({ format: 'a4', unit: 'mm', orientation: 'portrait' });
  assert.throws(
    () =>
      renderAddressCertificatePdf(
        docZero,
        { ...source, address: { ...baseAddress, progress: 0, status: 'pending' } },
        token,
        qr,
      ),
    /Registra tu domicilio primero/,
  );
});