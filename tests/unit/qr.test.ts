import { describe, expect, it } from "vitest";
import { BRAND_QR, renderBrandedQrSvg } from "@/lib/qr-brand";
import { buildFunnelUrl, generateQrPng, generateQrPngForSlug } from "@/lib/qr";
import { decodeQrPng } from "../helpers/decodeQrPng";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe("buildFunnelUrl", () => {
  it("encodes the canonical Rankhackers funnel URL", () => {
    expect(buildFunnelUrl("benjamin-smokovich")).toBe(
      "https://rankhackers.io/r/benjamin-smokovich",
    );
  });

  it("normalizes slug casing and whitespace", () => {
    expect(buildFunnelUrl("  Benjamin-Smokovich  ")).toBe(
      "https://rankhackers.io/r/benjamin-smokovich",
    );
  });

  it("returns null for empty slugs", () => {
    expect(buildFunnelUrl("")).toBeNull();
    expect(buildFunnelUrl("   ")).toBeNull();
  });
});

describe("branded QR rendering", () => {
  it("uses Rankhackers palette and chevron logo in SVG output", () => {
    const svg = renderBrandedQrSvg("https://rankhackers.io/r/benjamin-smokovich", {
      label: "Benjamin Smokovich",
    });

    expect(svg).toContain(BRAND_QR.tealDeep);
    expect(svg).toContain(BRAND_QR.teal);
    expect(svg).toContain("<rect");
    expect(svg).toContain("BENJAMIN SMOKOVICH");
  });
});

describe("generateQrPng", () => {
  it("returns a valid branded PNG buffer", async () => {
    const png = await generateQrPng("https://rankhackers.io/r/benjamin-smokovich");

    expect(Buffer.isBuffer(png)).toBe(true);
    expect(png.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
    expect(png.length).toBeGreaterThan(2_000);
  });

  it("decodes to the encoded funnel URL", async () => {
    const url = "https://rankhackers.io/r/benjamin-smokovich";
    const png = await generateQrPng(url);

    expect(await decodeQrPng(png)).toBe(url);
  });
});

describe("generateQrPngForSlug", () => {
  it("bundles funnel URL and PNG output", async () => {
    const result = await generateQrPngForSlug("sofia-r", { label: "Sofia R." });

    expect(result).not.toBeNull();
    expect(result?.funnelUrl).toBe("https://rankhackers.io/r/sofia-r");
    expect(result?.png.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
  });

  it("decodes to the canonical funnel URL for each slug", async () => {
    const benjamin = await generateQrPngForSlug("benjamin-smokovich", {
      label: "Benjamin Smokovich",
    });
    const sofia = await generateQrPngForSlug("sofia-r", { label: "Sofia R." });

    expect(benjamin).not.toBeNull();
    expect(sofia).not.toBeNull();
    expect(await decodeQrPng(benjamin!.png)).toBe("https://rankhackers.io/r/benjamin-smokovich");
    expect(await decodeQrPng(sofia!.png)).toBe("https://rankhackers.io/r/sofia-r");
  });
});
