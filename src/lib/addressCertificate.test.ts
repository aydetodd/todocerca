import { describe, expect, it } from 'bun:test';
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

describe('Certificado de Domicilio TodoCerca — niveles, herencia y regla 30x30', () => {
  it('etiqueta correctamente Principal 3/3, Sub-QR heredada 2/3 y Sub-QR en protocolo 30x30', () => {
    const principal = describeCertificateLevel(baseAddress, true);
    expect(principal.level).toBe(3);
    expect(principal.summary).toBe('3/3 · Domicilio Verificado');
    expect(principal.is30x30).toBe(false);

    const inherited = describeCertificateLevel(
      { ...baseAddress, progress: 2, status: 'pending', inheritance_source_qard: '5200260100000000' },
      false,
    );
    expect(inherited.level).toBe(2);
    expect(inherited.isInherited).toBe(true);
    expect(inherited.summary).toBe('2/3 · Identidad Biométrica (Pendiente de Testigos)');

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
    expect(strict.level).toBe(1);
    expect(strict.is30x30).toBe(true);
    expect(strict.daysRemaining).toBe(22);
    expect(strict.summary).toBe('1/3 · Autodeclarado (En validación estricta)');
    expect(strict.strictBadge).toBe('En validación estricta (8/30 días)');
    expect(strict.counterLabel).toBe('Día 8 de 30 · 7 testigos de 30 validados');
  });

  it('aplica regla de fricción 30x30 solo a tarjetas hijas con nivel heredado o >=2 y nunca a la Principal 00', () => {
    const changedAddr = { ...baseAddress, calle: 'Av. Miguel Alemán', numero: '900' };

    // Principal 00 is exempt from 30x30
    expect(willTrigger30x30(baseAddress, '5200260100000000', changedAddr)).toBe(false);

    // Child (11, 01, 02, 10) with inherited 2/3 changing address triggers 30x30
    const inheritedChild = { ...baseAddress, progress: 2, status: 'pending', inheritance_source_qard: '5200260100000000' };
    expect(willTrigger30x30(inheritedChild, '5200260100000011', changedAddr)).toBe(true);
    expect(willTrigger30x30(inheritedChild, '5200260100000001', changedAddr)).toBe(true);
    expect(willTrigger30x30(inheritedChild, '5200260100000002', changedAddr)).toBe(true);
    expect(willTrigger30x30(inheritedChild, '5200260100000010', changedAddr)).toBe(true);

    // Child keeping the exact same address does NOT trigger 30x30
    expect(willTrigger30x30(inheritedChild, '5200260100000011', baseAddress)).toBe(false);

    // Unverified 1/3 child without inheritance does NOT trigger 30x30
    const unverifiedChild = { ...baseAddress, progress: 1, status: 'pending' };
    expect(willTrigger30x30(unverifiedChild, '5200260100000011', changedAddr)).toBe(false);
  });

  it('no imprime Hermosillo en la fecha del certificado', () => {
    const formatted = formatCertificateDate('2026-11-30T23:00:00.000Z');
    expect(formatted).toContain('2026');
    expect(formatted.toLowerCase()).not.toContain('hermosillo');
  });

  it('genera PDF formal sin datos financieros, sin número de tarjeta y rechaza nivel 0/3', async () => {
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
    expect(text.startsWith('%PDF-')).toBe(true);
    expect(text).not.toContain('5200260100000000');
    expect(text).not.toContain('5200 2601');
    expect(containsForbiddenFinancialText('Martín Morales Blvd. Rodolfo Elías Calles 1425-B')).toBe(false);
    expect(containsForbiddenFinancialText('Saldo $500.00')).toBe(true);
    expect(containsForbiddenFinancialText('Tarjeta 5200 2601 0000 0000')).toBe(true);

    // Level 0/3 must be rejected
    const docZero = new jsPDF({ format: 'a4', unit: 'mm', orientation: 'portrait' });
    expect(() =>
      renderAddressCertificatePdf(
        docZero,
        { ...source, address: { ...baseAddress, progress: 0, status: 'pending' } },
        token,
        qr,
      ),
    ).toThrow('Registra tu domicilio primero');
  });
});