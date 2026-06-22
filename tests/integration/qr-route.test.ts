/** @vitest-environment node */
import "./load-env";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/qr/[slug]/route";
import { env } from "@/lib/env";
import { decodeQrPng } from "../helpers/decodeQrPng";

const hasDatabase = Boolean(env.databaseUrl);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe.skipIf(!hasDatabase)("GET /api/qr/[slug]", () => {
  it("returns PNG image for a seeded rep", async () => {
    const response = await GET(new Request("http://localhost/api/qr/benjamin-smokovich"), {
      params: Promise.resolve({ slug: "benjamin-smokovich" }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");

    const body = Buffer.from(await response.arrayBuffer());
    expect(body.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
  });

  it("returns a scannable QR that decodes to the rep funnel URL", async () => {
    const slug = "benjamin-smokovich";
    const response = await GET(new Request(`http://localhost/api/qr/${slug}`), {
      params: Promise.resolve({ slug }),
    });

    expect(response.status).toBe(200);

    const body = Buffer.from(await response.arrayBuffer());
    expect(await decodeQrPng(body)).toBe(`${env.appBaseUrl}/r/${slug}`);
  });

  it("returns 404 for unknown slug", async () => {
    const response = await GET(new Request("http://localhost/api/qr/unknown-rep-slug"), {
      params: Promise.resolve({ slug: "unknown-rep-slug" }),
    });

    expect(response.status).toBe(404);
    const json = (await response.json()) as { error: string };
    expect(json.error).toBe("Rep not found");
  });

  it("returns 404 for malformed slug", async () => {
    const response = await GET(new Request("http://localhost/api/qr/%20%20"), {
      params: Promise.resolve({ slug: "   " }),
    });

    expect(response.status).toBe(404);
  });
});
