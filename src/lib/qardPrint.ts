import jsPDF from "jspdf";
import QRCode from "qrcode";
import { protegerNombreQard, rayasNivelQard } from "@/lib/qardCardPresentation";
const todocercaLogoUrl = "/icon-512.png";

// ISO/IEC 7810 ID-1: 85.60 × 53.98 mm
const CARD_W = 85.6;
const CARD_H = 53.98;
const FOLD_H = CARD_H * 2; // frente + reverso (se dobla a la mitad)


function formatNumero(n: string) {
  const d = (n || "").replace(/\D/g, "").padEnd(16, "0").slice(0, 16);
  return `${d.slice(0, 4)} ${d.slice(4, 8)} ${d.slice(8, 12)} ${d.slice(12, 16)}`;
}

// Línea punteada manual (setLineDashPattern es inconsistente entre versiones de jsPDF)
function dashedLine(
  doc: jsPDF,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  dash = 1.2,
  gap = 1.2
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len === 0) return;
  const ux = dx / len;
  const uy = dy / len;
  let d = 0;
  while (d < len) {
    const e = Math.min(d + dash, len);
    doc.line(x1 + ux * d, y1 + uy * d, x1 + ux * e, y1 + uy * e);
    d = e + gap;
  }
}

// Degradado diagonal (135deg) idéntico al plástico de la app.
function gradientRect(doc: jsPDF, x: number, y: number, w: number, h: number) {
  const from = [21, 33, 50]; // hsl(215 40% 14%)
  const middle = [36, 53, 76]; // hsl(215 35% 22%)
  const to = [194, 52, 0]; // hsl(16 100% 38%)
  const cols = 90;
  const rows = 40;
  const cw = w / cols;
  const ch = h / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const t = (i / (cols - 1)) * 0.75 + (j / (rows - 1)) * 0.25;
      const firstHalf = t <= 0.45;
      const localT = firstHalf ? t / 0.45 : (t - 0.45) / 0.55;
      const start = firstHalf ? from : middle;
      const end = firstHalf ? middle : to;
      doc.setFillColor(
        Math.round(start[0] + (end[0] - start[0]) * localT),
        Math.round(start[1] + (end[1] - start[1]) * localT),
        Math.round(start[2] + (end[2] - start[2]) * localT)
      );
      doc.rect(x + i * cw, y + j * ch, cw + 0.12, ch + 0.12, "F");
    }
  }
}


// Devuelve el QR ya girado 180° como PNG dataURL
async function qrDataUrl(value: string, rotated: boolean) {
  const url = await QRCode.toDataURL(value, {
    errorCorrectionLevel: "H",
    margin: 0,
    width: 700,
    color: { dark: "#000000", light: "#FFFFFF" },
  });
  if (!rotated) return url;
  return await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d");
      if (!ctx) { resolve(url); return; }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate(Math.PI);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = () => resolve(url);
    img.src = url;
  });
}

async function loadLogo(): Promise<string | null> {
  try {
    const res = await fetch(todocercaLogoUrl);
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function drawCard(
  doc: jsPDF,
  x: number,
  y: number,
  opts: {
    qardNumber: string;
    vencimiento: string;
    alias?: string | null;
    subtitle?: string;
    nivel?: number;
    qrFront: string;
    qrBack: string;
    logo: string | null;
    operational?: QardOperationalPrint;
  }
) {
  const { qardNumber, vencimiento, alias, qrFront, qrBack, logo, operational } = opts;
  const subtitle = operational?.companyName || opts.subtitle || "Tarjeta principal · 00";

  // ================= FRENTE (mitad superior) — idéntico a la app =================
  // La tarjeta en pantalla mide 340 px de ancho: convertimos px -> mm.
  const K = CARD_W / 340;
  const px = (v: number) => v * K;

  // Esquinas redondeadas (rounded-2xl = 16px) recortando el degradado
  const radius = px(16);
  let clipped = false;
  try {
    (doc as any).saveGraphicsState();
    (doc as any).roundedRect(x, y, CARD_W, CARD_H, radius, radius, null);
    (doc as any).clip();
    (doc as any).discardPath?.();
    clipped = true;
  } catch {
    clipped = false;
  }

  gradientRect(doc, x, y, CARD_W, CARD_H);

  if (clipped) {
    try {
      (doc as any).restoreGraphicsState();
    } catch {
      /* noop */
    }
  }

  // --- Encabezado: logo recortado en círculo (sin aro blanco alrededor) ---
   const logoD = px(32);
  const logoCx = x + px(20) + logoD / 2;
  const logoCy = y + px(20) + logoD / 2;
  if (logo) {
    let logoClipped = false;
    try {
      (doc as any).saveGraphicsState();
      (doc as any).circle(logoCx, logoCy, logoD / 2, null);
      (doc as any).clip();
      (doc as any).discardPath?.();
      logoClipped = true;
    } catch {
      logoClipped = false;
    }
    doc.addImage(logo, "JPEG", logoCx - logoD / 2, logoCy - logoD / 2, logoD, logoD);
    if (logoClipped) {
      try {
        (doc as any).restoreGraphicsState();
      } catch {
        /* noop */
      }
    }
  } else {
    doc.setFillColor(255, 255, 255);
    doc.circle(logoCx, logoCy, logoD / 2, "F");
  }

  // Marca "QaRd" (mayúsculas espaciadas) + subtítulo
   const txtX = x + px(20 + 32 + 8);
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text("QaRd", txtX, y + px(38));

  doc.setFontSize(6.4);
  doc.setTextColor(178, 186, 198);
   doc.setFontSize(5.2);
   const headerLines = doc.splitTextToSize(subtitle, px(176));
   doc.text(headerLines[0] ?? subtitle, txtX, y + px(50));
   if (operational?.companyAddress) {
     const addressLines = doc.splitTextToSize(operational.companyAddress, px(176));
     doc.text(addressLines[0] ?? operational.companyAddress, txtX, y + px(60));
   }
  // --- QR pequeño arriba a la derecha (caja blanca con padding 6px) ---
   const qrBox = px(56);
   const qrImg = px(48);
   const qrBoxX = x + px(340 - 20 - 56);
  const qrBoxY = y + px(20);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(qrBoxX, qrBoxY, qrBox, qrBox, px(6), px(6), "F");
   doc.addImage(qrFront, "PNG", qrBoxX + px(4), qrBoxY + px(4), qrImg, qrImg);

  // --- Chip dorado (44x32 px), sin cruces, con brillo ---
  const chipX = x + px(20);
   const chipY = y + px(92);
   const chipW = px(36);
   const chipH = px(24);
  const chipSteps = 24;
  for (let i = 0; i < chipSteps; i++) {
    const t = i / (chipSteps - 1);
    // #e6c565 -> #b9902f (45%) -> #f3dc9a (70%) -> #c9a13f
    const stops: Array<[number, number[]]> = [
      [0, [230, 197, 101]],
      [0.45, [185, 144, 47]],
      [0.7, [243, 220, 154]],
      [1, [201, 161, 63]],
    ];
    let a = stops[0];
    let b = stops[stops.length - 1];
    for (let s = 0; s < stops.length - 1; s++) {
      if (t >= stops[s][0] && t <= stops[s + 1][0]) {
        a = stops[s];
        b = stops[s + 1];
        break;
      }
    }
    const lt = b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]);
    doc.setFillColor(
      Math.round(a[1][0] + (b[1][0] - a[1][0]) * lt),
      Math.round(a[1][1] + (b[1][1] - a[1][1]) * lt),
      Math.round(a[1][2] + (b[1][2] - a[1][2]) * lt)
    );
    doc.rect(chipX + (chipW * i) / chipSteps, chipY, chipW / chipSteps + 0.1, chipH, "F");
  }
  doc.setDrawColor(245, 228, 170);
  doc.setLineWidth(0.12);
  doc.roundedRect(chipX, chipY, chipW, chipH, px(6), px(6), "S");

  // --- Contactless: 3 arcos (como el SVG de la app) ---
   const clX = x + px(20 + 36 + 12);
  const clCy = chipY + chipH / 2;
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.28);
  Array.from({ length: rayasNivelQard(opts.nivel ?? 0) }, (_, i) => i).forEach((i) => {
    const r = px(5 + i * 4);
    const cx = clX - px(1);
    const segs = 12;
    for (let s = 0; s < segs; s++) {
      const a1 = -Math.PI / 3 + (s / segs) * ((2 * Math.PI) / 3);
      const a2 = -Math.PI / 3 + ((s + 1) / segs) * ((2 * Math.PI) / 3);
      doc.line(cx + r * Math.cos(a1), clCy + r * Math.sin(a1), cx + r * Math.cos(a2), clCy + r * Math.sin(a2));
    }
  });

  // --- Número 16 dígitos (mono, justificado como en pantalla) ---
  doc.setFont("courier", "normal");
   doc.setFontSize(11.5);
  doc.setTextColor(255, 255, 255);
  const grupos = formatNumero(qardNumber).split(" ");
  const numY = y + px(161);
  const leftX = x + px(20);
  const rightX = x + px(320);
  const gW = doc.getTextWidth(grupos[0]);
  const span = rightX - leftX - gW;
  grupos.forEach((g, i) => {
    doc.text(g, leftX + (span * i) / 3, numY);
  });

  // --- Pie: asistencia conserva su titular completo; QaRd financiera conserva su protección ---
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.2);
  doc.setTextColor(170, 178, 192);
   const labelY = y + px(182);
   const valueY = y + px(198);
   const expiryX = x + px(206);
   const cvvX = x + px(280);
    doc.text("TITULAR", leftX, labelY);
  const holderName = operational ? (alias || "") : protegerNombreQard(alias || "");
  doc.setFont("helvetica", "bold");
  let fontSize = 7;
  doc.setFontSize(fontSize);
   while (doc.getTextWidth(holderName) > px(176) && fontSize > 1) {
    fontSize -= 0.25;
    doc.setFontSize(fontSize);
  }
  doc.setTextColor(255, 255, 255);
   doc.text(holderName || (operational ? "Titular" : "****"), leftX, valueY);
  doc.setFont("helvetica", "normal");
  if (operational) {
    const balanceX = x + px(320);
    doc.setFontSize(5.2);
    doc.setTextColor(170, 178, 192);
    doc.text("Saldo:", balanceX, labelY, { align: "right" });
    doc.setFont("courier", "bold");
    doc.setFontSize(7);
    doc.setTextColor(255, 255, 255);
    doc.text(`${operational.balanceMxn.toFixed(2)} pesos`, balanceX, valueY, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.2);
    doc.text("solo asistencia", balanceX, valueY + px(11), { align: "right" });
  } else {
    doc.setFontSize(5.2);
    doc.text("VENCE", expiryX, labelY);
    doc.text("CVV", cvvX, labelY, { align: "center" });
    doc.setFont("courier", "bold");
    doc.setFontSize(7);
    doc.text(vencimiento || "12/99", expiryX, valueY);
    doc.text("***", cvvX, valueY, { align: "center" });
  }





  // ================= REVERSO (mitad inferior) — solo QR grande de cabeza =================
  const backTop = y + CARD_H;
  doc.setFillColor(255, 255, 255);
  doc.rect(x, backTop, CARD_W, CARD_H, "F");

  const qrSize = 42;
  doc.addImage(
    qrBack,
    "PNG",
    x + (CARD_W - qrSize) / 2,
    backTop + (CARD_H - qrSize) / 2,
    qrSize,
    qrSize
  );

  // ============ Bordes: cortar (punteado fino) ============
  doc.setDrawColor(150);
  doc.setLineWidth(0.15);
  dashedLine(doc, x, y, x + CARD_W, y);
  dashedLine(doc, x + CARD_W, y, x + CARD_W, y + FOLD_H);
  dashedLine(doc, x + CARD_W, y + FOLD_H, x, y + FOLD_H);
  dashedLine(doc, x, y + FOLD_H, x, y);

  // ============ Doblez (a la mitad) ============
  doc.setDrawColor(90);
  dashedLine(doc, x, y + CARD_H, x + CARD_W, y + CARD_H, 2.5, 1.5);
}

export type QardOperationalPrint = {
  companyName: string;
  companyAddress: string;
  balanceMxn: number;
};

export type QardCardPrint = {
  qardNumber: string;
  vencimiento?: string | null;
  alias?: string | null;
  subtitle?: string;
  copias?: number;
  saldoUrl?: string;
  nivel?: number;
  activada?: boolean;
  operational?: QardOperationalPrint;
};

export type QardPdfFile = { blob: Blob; filename: string; pages: number };

/** Arma el PDF sin entregarlo; quien llama decide si lo muestra, descarga o comparte. */
export async function crearPdfTarjetasQard(
  input: string | QardCardPrint[],
  vencimiento = "12/99",
  alias?: string | null
): Promise<QardPdfFile | null> {
  const cards: QardCardPrint[] =
    typeof input === "string"
      ? [{ qardNumber: input, vencimiento, alias, copias: 4 }]
      : input.filter(card => card.activada === true);

  if (!cards.length) return null;

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = 210;
  const pageH = 297;

  const cols = 2;
  const rows = 2;
  const gapX = 8;
  const gapY = 10;
  const perPage = cols * rows;
  const totalW = cols * CARD_W + (cols - 1) * gapX;
  const totalH = rows * FOLD_H + (rows - 1) * gapY;
  const originX = (pageW - totalW) / 2;
  const originY = (pageH - totalH) / 2;

  const logo = await loadLogo();

  // Expandir copias
  const slots: QardCardPrint[] = [];
  cards.forEach((c) => {
    const n = Math.max(1, c.copias ?? (cards.length === 1 ? 4 : 1));
    for (let i = 0; i < n; i++) slots.push(c);
  });

  const tituloBase = cards[0]?.operational
    ? `QaRd de asistencia${cards.length > 1 ? ` · ${cards.length} tarjetas` : cards[0].alias ? " · " + cards[0].alias : ""}`
    : cards.length === 1
      ? `Tarjetas QaRd${cards[0].alias ? " · " + protegerNombreQard(cards[0].alias) : ""}`
      : `Tarjetas QaRd (${cards.length})`;

  const qrCache = new Map<string, { front: string; back: string }>();
  const getQr = async (v: string) => {
    if (!qrCache.has(v)) {
      qrCache.set(v, { front: await qrDataUrl(v, false), back: await qrDataUrl(v, true) });
    }
    const cached = qrCache.get(v);
    if (!cached) throw new Error("No se pudo generar el QR");
    return cached;
  };

  for (let i = 0; i < slots.length; i++) {
    const pos = i % perPage;
    if (i > 0 && pos === 0) doc.addPage();
    if (pos === 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(40);
      doc.text(`${tituloBase} · recortar, doblar y enmicar`, pageW / 2, originY - 6, {
        align: "center",
      });
    }
    const card = slots[i];
    const { front, back } = await getQr(card.qardNumber);
    const x = originX + (pos % cols) * (CARD_W + gapX);
    const y = originY + Math.floor(pos / cols) * (FOLD_H + gapY);
    await drawCard(doc, x, y, {
      qardNumber: card.qardNumber,
      vencimiento: card.vencimiento || "12/99",
      alias: card.alias,
      subtitle: card.subtitle,
      nivel: card.nivel,
      qrFront: front,
      qrBack: back,
      logo,
      operational: card.operational,
    });
  }



  // Página de "Consultar saldo": un QR por tarjeta con código secreto (no adivinable)
  const conSaldo = cards.filter((c) => c.saldoUrl);
  if (conSaldo.length) {
    doc.addPage();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(40);
    doc.text("Consultar saldo QaRd · recorta y pega junto a tu tarjeta", pageW / 2, 18, { align: "center" });
    const size = 40;
    for (let i = 0; i < conSaldo.length; i++) {
      const c = conSaldo[i];
      const col = i % 3, row = Math.floor(i / 3) % 4;
      if (i > 0 && i % 12 === 0) doc.addPage();
      const x = 20 + col * 60, y = 30 + row * 62;
      const img = await QRCode.toDataURL(c.saldoUrl ?? "", { errorCorrectionLevel: "M", margin: 1, width: 400 });
      doc.addImage(img, "PNG", x, y, size, size);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(`Saldo · terminación ${c.qardNumber.replace(/\D/g, "").slice(-4)}`, x + size / 2, y + size + 5, { align: "center" });
    }
  }

  // Pie
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text(
    "Imprime en papel blanco tamaño carta/A4 al 100% (sin ajuste). Recorta por el borde punteado y dobla por la línea central.",
    pageW / 2,
    pageH - 10,
    { align: "center" }
  );

  const filename = `QaRd-${cards.length === 1 ? cards[0].qardNumber : "tarjetas"}.pdf`;
  return { blob: doc.output("blob"), filename, pages: doc.getNumberOfPages() };
}

/** Descarga directa del archivo; el enlace se libera después de dar tiempo al navegador. */
export function descargarPdfQard(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function generarPdfTarjetasQard(
  input: string | QardCardPrint[],
  vencimiento = "12/99",
  alias?: string | null
) {
  const pdf = await crearPdfTarjetasQard(input, vencimiento, alias);
  if (!pdf) return;
  const { blob, filename } = pdf;

  // 1) Solo teléfonos y tabletas usan la hoja nativa; en computadora abría «Compartir» en vez de descargar.
  if (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches) {
    try {
      const file = new File([blob], filename, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return;
      }
    } catch (error) {
      if ((error as DOMException)?.name === "AbortError") return;
    }
  }

  descargarPdfQard(blob, filename);
}
