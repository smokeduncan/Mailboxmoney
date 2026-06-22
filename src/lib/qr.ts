import { env } from "@/lib/env";
import { renderBrandedQrPng } from "@/lib/qr-brand";
import { normalizeRepSlug } from "@/lib/rep";

const DEFAULT_QR_SIZE = 512;

export function buildFunnelUrl(slug: string): string | null {
  const normalized = normalizeRepSlug(slug);
  if (!normalized) return null;

  const base = env.appBaseUrl.replace(/\/$/, "");
  return `${base}/r/${normalized}`;
}

export type QrPngOptions = {
  size?: number;
  label?: string;
};

/** Generate a branded PNG buffer encoding the funnel URL for a rep slug. */
export async function generateQrPngForSlug(
  slug: string,
  options: QrPngOptions = {},
): Promise<{ funnelUrl: string; png: Buffer } | null> {
  const funnelUrl = buildFunnelUrl(slug);
  if (!funnelUrl) return null;

  const png = await generateQrPng(funnelUrl, {
    size: options.size ?? DEFAULT_QR_SIZE,
    label: options.label ?? "Rankhackers.io",
  });

  return { funnelUrl, png };
}

export async function generateQrPng(url: string, options: QrPngOptions = {}): Promise<Buffer> {
  return renderBrandedQrPng(url, {
    size: options.size ?? DEFAULT_QR_SIZE,
    label: options.label ?? "Rankhackers.io",
  });
}
