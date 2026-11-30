import {
  CERTIFICATE_STAGES,
  containsForbiddenFinancialText,
  describeCertificateLevel,
  formatCertificateDate,
  formatFullAddress,
  type AddressCertificateSource,
} from './addressCertificate.ts';
import { TODOCERCA_LOGO_PNG } from './todocercaLogoPng.ts';

export const certificatePalette = {
  paper: [253, 251, 247] as const,        // #FDFBF7
  blue: [30, 58, 138] as const,           // #1E3A8A
  gold: [212, 175, 55] as const,          // #D4AF37
  goldDeep: [166, 130, 30] as const,      // #A6821E
  ink: [55, 65, 81] as const,             // #374151
  muted: [107, 114, 128] as const,        // #6B7280
  activeBg: [255, 251, 235] as const,     // #FFFBEB
  activeBorder: [217, 119, 6] as const,   // #D97706
  activeText: [180, 83, 9] as const,      // #B45309
  doneBg: [239, 246, 255] as const,       // #EFF6FF
  inactiveBg: [243, 244, 246] as const,   // #F3F4F6
  inactiveBorder: [209, 213, 219] as const,
  inactiveText: [107, 114, 128] as const, // #6B7280 readable print gray
  divider: [229, 222, 201] as const,
  white: [255, 255, 255] as const,
};

type PdfCanvas = {
  setFillColor(r: number, g: number, b: number): unknown;
  setDrawColor(r: number, g: number, b: number): unknown;
  setTextColor(r: number, g: number, b: number): unknown;
  setLineWidth(width: number): unknown;
  setFont(font: string, style: string): unknown;
  setFontSize(size: number): unknown;
  rect(x: number, y: number, w: number, h: number, style?: string): unknown;
  roundedRect(x: number, y: number, w: number, h: number, rx: number, ry: number, style?: string): unknown;
  circle(x: number, y: number, r: number, style?: string): unknown;
  line(x1: number, y1: number, x2: number, y2: number): unknown;
  text(text: string | string[], x: number, y: number, options?: { align?: 'left' | 'center' | 'right' }): unknown;
  splitTextToSize(text: string, width: number): string[];
  addImage(image: string, format: string, x: number, y: number, w: number, h: number): unknown;
};

export function renderAddressCertificatePdf(
  doc: PdfCanvas,
  source: AddressCertificateSource,
  verificationToken: string,
  qrDataUrl: string,
) {
  const p = certificatePalette;
  const info = describeCertificateLevel(source.address, source.is_principal);
  if (info.level < 1) {
    throw new Error('Registra tu domicilio primero');
  }

  const holderName = (source.holder_name || 'Titular TodoCerca').trim();
  const fullAddress = formatFullAddress(source.address);
  const issuedLabel = formatCertificateDate(source.issued_at);

  // Guardrail: never allow financial data or card numbers inside the certificate
  if (containsForbiddenFinancialText(`${holderName} ${fullAddress} ${info.summary}`)) {
    throw new Error('Contenido inválido para Certificado de Domicilio');
  }

  const drawText = (
    content: string | string[],
    x: number,
    y: number,
    opts: { font?: 'times' | 'helvetica' | 'courier'; style?: 'normal' | 'bold' | 'italic' | 'bolditalic'; size?: number; color?: readonly [number, number, number]; align?: 'left' | 'center' | 'right' } = {},
  ) => {
    doc.setFont(opts.font ?? 'helvetica', opts.style ?? 'normal');
    doc.setFontSize(opts.size ?? 10);
    const c = opts.color ?? p.ink;
    doc.setTextColor(c[0], c[1], c[2]);
    doc.text(content, x, y, { align: opts.align ?? 'left' });
  };

  // Cream paper background (A4 portrait: 210 x 297 mm)
  doc.setFillColor(...p.paper);
  doc.rect(0, 0, 210, 297, 'F');

  // Thick outer border (TodoCerca Blue #1E3A8A)
  doc.setDrawColor(...p.blue);
  doc.setLineWidth(2.6);
  doc.rect(10, 10, 190, 277, 'S');

  // Thin inner border (Gold #D4AF37)
  doc.setDrawColor(...p.gold);
  doc.setLineWidth(0.65);
  doc.rect(14.5, 14.5, 181, 268, 'S');

  // Subtle inner gold corner ornaments
  doc.setLineWidth(0.45);
  const corners: [number, number, number, number][] = [
    [17, 17, 1, 1],
    [193, 17, -1, 1],
    [17, 280, 1, -1],
    [193, 280, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    doc.line(cx, cy, cx + dx * 6, cy);
    doc.line(cx, cy, cx, cy + dy * 6);
  }

  // Header: centered TodoCerca logo + Serif Title + Gold Subtitle
  doc.addImage(TODOCERCA_LOGO_PNG, 'PNG', 93, 21, 24, 24);
  drawText('TODOCERCA', 105, 50, { font: 'helvetica', style: 'bold', size: 9, color: p.blue, align: 'center' });
  drawText('CERTIFICADO DE DOMICILIO', 105, 61, { font: 'times', style: 'bold', size: 23, color: p.blue, align: 'center' });
  drawText('Registro en Libro Inmutable · Verificación Criptográfica', 105, 69, {
    font: 'times',
    style: 'italic',
    size: 11,
    color: p.goldDeep,
    align: 'center',
  });
  doc.setDrawColor(...p.gold);
  doc.setLineWidth(0.5);
  doc.line(54, 75, 156, 75);

  // Legal Body
  const introLines = doc.splitTextToSize(
    'TodoCerca certifica la validez, autenticidad e integridad del domicilio registrado en su Libro Inmutable a nombre de:',
    150,
  );
  drawText(introLines, 105, 88, { font: 'helvetica', style: 'normal', size: 10.8, color: p.ink, align: 'center' });

  // Holder Name (large calligraphic italic serif, TodoCerca Blue + gold underline)
  const nameSize = holderName.length > 42 ? 17 : holderName.length > 28 ? 20 : 25;
  const nameLines = doc.splitTextToSize(holderName, 158);
  drawText(nameLines.slice(0, 2), 105, nameLines.length > 1 ? 108 : 113, {
    font: 'times',
    style: 'bolditalic',
    size: nameSize,
    color: p.blue,
    align: 'center',
  });
  const underlineY = nameLines.length > 1 ? 121 : 118.5;
  doc.setDrawColor(...p.gold);
  doc.setLineWidth(0.6);
  doc.line(42, underlineY, 168, underlineY);

  // Full Address (bold sans-serif, centered)
  drawText('DOMICILIO REGISTRADO', 105, underlineY + 10, {
    font: 'helvetica',
    style: 'bold',
    size: 8,
    color: p.muted,
    align: 'center',
  });
  const addrLines = doc.splitTextToSize(fullAddress, 138);
  if (addrLines.length > 4) {
    throw new Error('El domicilio es demasiado largo para una página.');
  }
  drawText(addrLines, 105, underlineY + 18, {
    font: 'helvetica',
    style: 'bold',
    size: addrLines.length > 2 ? 11 : 12.2,
    color: p.ink,
    align: 'center',
  });

  // Section divider
  doc.setDrawColor(...p.divider);
  doc.setLineWidth(0.35);
  doc.line(24, 158, 186, 158);

  // Verification Level (Traffic Light Pills)
  drawText('NIVEL DE VERIFICACIÓN ALCANZADO', 105, 168, {
    font: 'times',
    style: 'bold',
    size: 11.5,
    color: p.blue,
    align: 'center',
  });

  const pillW = 51;
  const pillH = 13.5;
  const pillGap = 4.5;
  const pillStartX = 24;
  const pillY = 175;

  CERTIFICATE_STAGES.forEach((stage, i) => {
    const x = pillStartX + i * (pillW + pillGap);
    const isActive = stage.level === info.level;
    const isCompleted = stage.level < info.level;

    if (isActive) {
      doc.setFillColor(...p.activeBg);
      doc.setDrawColor(...p.activeBorder);
      doc.setLineWidth(0.75);
    } else if (isCompleted) {
      doc.setFillColor(...p.doneBg);
      doc.setDrawColor(...p.blue);
      doc.setLineWidth(0.4);
    } else {
      doc.setFillColor(...p.inactiveBg);
      doc.setDrawColor(...p.inactiveBorder);
      doc.setLineWidth(0.35);
    }
    doc.roundedRect(x, pillY, pillW, pillH, 3.2, 3.2, 'FD');

    drawText(stage.label, x + pillW / 2, pillY + 8.3, {
      font: 'helvetica',
      style: isActive || isCompleted ? 'bold' : 'normal',
      size: 8.3,
      color: isActive ? p.activeText : isCompleted ? p.blue : p.inactiveText,
      align: 'center',
    });
  });

  // Current level summary text
  drawText(info.summary, 105, 198, {
    font: 'helvetica',
    style: 'bold',
    size: 10.2,
    color: info.level === 3 ? p.blue : p.activeText,
    align: 'center',
  });

  // Strict 30x30 badge & counter when active
  if (info.is30x30 && info.strictBadge && info.counterLabel) {
    doc.setFillColor(...p.activeBg);
    doc.setDrawColor(...p.activeBorder);
    doc.setLineWidth(0.5);
    doc.roundedRect(32, 203, 146, 13, 3, 3, 'FD');
    drawText(info.strictBadge, 105, 208.3, {
      font: 'helvetica',
      style: 'bold',
      size: 8.5,
      color: p.activeText,
      align: 'center',
    });
    drawText(info.counterLabel, 105, 213.4, {
      font: 'helvetica',
      style: 'normal',
      size: 8,
      color: p.ink,
      align: 'center',
    });
  } else if (info.isInherited && info.level === 2) {
    drawText('Domicilio prellenado por herencia · Falta completar testigos virtuales 3x3 en esta tarjeta.', 105, 206, {
      font: 'helvetica',
      style: 'italic',
      size: 8.3,
      color: p.muted,
      align: 'center',
    });
  }

  // Footer separator
  doc.setDrawColor(...p.gold);
  doc.setLineWidth(0.45);
  doc.line(22, 223, 188, 223);

  // Footer Left: QR Code
  doc.setFillColor(...p.white);
  doc.setDrawColor(...p.blue);
  doc.setLineWidth(0.45);
  doc.rect(22, 229, 36, 36, 'FD');
  doc.addImage(qrDataUrl, 'PNG', 23.5, 230.5, 33, 33);
  drawText('Escanear para verificar', 40, 270, { font: 'helvetica', style: 'bold', size: 6.8, color: p.blue, align: 'center' });
  drawText('todocerca.mx/verificar/domicilio', 40, 274, { font: 'helvetica', style: 'normal', size: 6.2, color: p.muted, align: 'center' });

  // Footer Center: Date, Legal SHA-256 note, and Hash
  drawText(`Fecha de emisión: ${issuedLabel}`, 63, 233.5, {
    font: 'helvetica',
    style: 'bold',
    size: 8.8,
    color: p.blue,
  });
  const legalSealLines = doc.splitTextToSize(
    'Sello criptográfico SHA-256 registrado en el Libro Inmutable de TodoCerca. Este documento acredita únicamente la autenticidad e integridad del domicilio registrado.',
    84,
  );
  drawText(legalSealLines, 63, 239.5, { font: 'helvetica', style: 'normal', size: 7.4, color: p.ink });

  drawText('Código de verificación (SHA-256):', 63, 256.5, {
    font: 'helvetica',
    style: 'bold',
    size: 7,
    color: p.muted,
  });
  const tokenLines = [verificationToken.slice(0, 32), verificationToken.slice(32, 64)].filter(Boolean);
  drawText(tokenLines, 63, 261.2, { font: 'courier', style: 'normal', size: 7.2, color: p.blue });
  drawText('Comprobación pública sin datos personales sensibles.', 63, 270.5, {
    font: 'helvetica',
    style: 'italic',
    size: 6.8,
    color: p.muted,
  });

  // Footer Bottom-Right: Circular Gold & Blue Official Seal
  const scx = 171;
  const scy = 249;
  doc.setFillColor(...p.activeBg);
  doc.setDrawColor(...p.blue);
  doc.setLineWidth(1.1);
  doc.circle(scx, scy, 17, 'FD');

  doc.setDrawColor(...p.gold);
  doc.setLineWidth(0.65);
  doc.circle(scx, scy, 14.5, 'S');

  doc.setDrawColor(...p.blue);
  doc.setLineWidth(0.3);
  doc.circle(scx, scy, 11.2, 'S');

  doc.setFillColor(...p.goldDeep);
  doc.circle(scx, scy - 12.85, 0.6, 'F');
  drawText('TODOCERCA', scx, scy - 2.2, { font: 'helvetica', style: 'bold', size: 7.2, color: p.blue, align: 'center' });
  doc.setDrawColor(...p.gold);
  doc.setLineWidth(0.4);
  doc.line(scx - 7.5, scy, scx + 7.5, scy);
  drawText('LIBRO', scx, scy + 3.6, { font: 'times', style: 'bold', size: 6.4, color: p.goldDeep, align: 'center' });
  drawText('INMUTABLE', scx, scy + 7.1, { font: 'times', style: 'bold', size: 6.2, color: p.goldDeep, align: 'center' });
  doc.setFillColor(...p.goldDeep);
  doc.circle(scx, scy + 12.85, 0.6, 'F');

  return { info, holderName, fullAddress, issuedLabel };
}