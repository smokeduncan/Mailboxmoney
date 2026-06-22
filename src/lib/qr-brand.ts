import { create } from "qrcode";
import sharp from "sharp";

export const BRAND_QR = {
  canvas: "#0c1118",
  panel: "#eaf1f8",
  panelInner: "#f6f9fc",
  border: "rgba(92, 196, 245, 0.42)",
  glow: "rgba(28, 167, 236, 0.18)",
  ink: "#0a0e15",
  teal: "#1ca7ec",
  tealBright: "#5cc4f5",
  tealDeep: "#0e6ca0",
  label: "#9db1c4",
} as const;

export type BrandedQrOptions = {
  size?: number;
  label?: string;
};

function inLogoZone(row: number, col: number, size: number) {
  const center = Math.floor(size / 2);
  return Math.abs(row - center) <= 3 && Math.abs(col - center) <= 3;
}

function chevronLogoMarkup(cx: number, cy: number, scale: number) {
  const w = 22 * scale;
  const h = 7 * scale;
  const gap = 2.5 * scale;
  const y1 = cy - h - gap;
  const y2 = cy - h / 2;
  const y3 = cy + gap;

  const chevron = (y: number, fill: string) =>
    `<polygon points="${cx - w / 2},${y} ${cx},${y + h * 0.55} ${cx + w / 2},${y} ${cx + w / 2},${y + h * 0.45} ${cx},${y + h} ${cx - w / 2},${y + h * 0.45}" fill="${fill}" />`;

  return `${chevron(y1, BRAND_QR.ink)}${chevron(y2, BRAND_QR.teal)}${chevron(y3, BRAND_QR.tealBright)}`;
}

export function renderBrandedQrSvg(url: string, options: BrandedQrOptions = {}): string {
  const size = options.size ?? 512;
  const label = options.label?.trim();
  const footerHeight = label ? 42 : 0;
  const canvasHeight = size + footerHeight;

  const qr = create(url, { errorCorrectionLevel: "H" });
  const modules = qr.modules;
  const matrixSize = modules.size;

  const frame = 28;
  const qrArea = size - frame * 2;
  const cell = qrArea / matrixSize;
  const originX = frame;
  const originY = frame;

  const dots: string[] = [];

  for (let row = 0; row < matrixSize; row += 1) {
    for (let col = 0; col < matrixSize; col += 1) {
      if (!modules.get(row, col)) continue;
      if (inLogoZone(row, col, matrixSize)) continue;

      const x = originX + col * cell;
      const y = originY + row * cell;
      dots.push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" />`,
      );
    }
  }

  const logoSize = cell * 7.2;
  const logoX = originX + (matrixSize * cell - logoSize) / 2;
  const logoY = originY + (matrixSize * cell - logoSize) / 2;
  const logoCx = logoX + logoSize / 2;
  const logoCy = logoY + logoSize / 2;

  const labelMarkup = label
    ? `<text x="${size / 2}" y="${size + 28}" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-size="13" font-weight="600" letter-spacing="0.14em" fill="${BRAND_QR.label}">${escapeXml(label.toUpperCase())}</text>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${canvasHeight}" viewBox="0 0 ${size} ${canvasHeight}" role="img" aria-label="Rankhackers.io QR code">
  <defs>
    <radialGradient id="rh-panel-glow" cx="50%" cy="18%" r="72%">
      <stop offset="0%" stop-color="${BRAND_QR.glow}" />
      <stop offset="100%" stop-color="rgba(12, 17, 24, 0)" />
    </radialGradient>
    <filter id="rh-soft-shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="rgba(0,0,0,0.45)" />
    </filter>
  </defs>

  <rect width="${size}" height="${canvasHeight}" rx="28" fill="${BRAND_QR.canvas}" />
  <rect x="1.5" y="1.5" width="${size - 3}" height="${canvasHeight - 3}" rx="26.5" fill="none" stroke="${BRAND_QR.border}" stroke-width="1.5" />
  <rect width="${size}" height="${canvasHeight}" rx="28" fill="url(#rh-panel-glow)" />

  <rect x="${frame - 8}" y="${frame - 8}" width="${qrArea + 16}" height="${qrArea + 16}" rx="22" fill="${BRAND_QR.panel}" />
  <rect x="${frame - 2}" y="${frame - 2}" width="${qrArea + 4}" height="${qrArea + 4}" rx="18" fill="${BRAND_QR.panelInner}" />

  <g fill="${BRAND_QR.tealDeep}">${dots.join("")}</g>

  <rect x="${logoX}" y="${logoY}" width="${logoSize}" height="${logoSize}" rx="${logoSize * 0.24}" fill="${BRAND_QR.panelInner}" stroke="${BRAND_QR.border}" stroke-width="1.2" />
  ${chevronLogoMarkup(logoCx, logoCy - cell * 0.2, cell * 0.34)}

  ${labelMarkup}
</svg>`;
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function renderBrandedQrPng(url: string, options: BrandedQrOptions = {}): Promise<Buffer> {
  const svg = renderBrandedQrSvg(url, options);
  return sharp(Buffer.from(svg)).png().toBuffer();
}
