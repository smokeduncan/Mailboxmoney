/** @vitest-environment node */
import "./load-env";
import { describe, expect, it } from "vitest";
import { getRepBySlug } from "@/lib/rep";
import { buildFunnelUrl } from "@/lib/qr";
import { env } from "@/lib/env";

const hasDatabase = Boolean(env.databaseUrl);

describe.skipIf(!hasDatabase)("Funnel route data", () => {
  it("resolves seeded rep slug for funnel page", async () => {
    const rep = await getRepBySlug("benjamin-smokovich");

    expect(rep).not.toBeNull();
    expect(rep?.displayName).toBe("Benjamin Smokovich");
    expect(buildFunnelUrl(rep!.slug)).toBe(`${env.appBaseUrl}/r/benjamin-smokovich`);
  });

  it("returns null for unknown slug (page should 404)", async () => {
    expect(await getRepBySlug("unknown-rep-slug-xyz")).toBeNull();
  });
});
