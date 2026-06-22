/** @vitest-environment node */
import "./load-env";
import { describe, expect, it } from "vitest";
import { resolveSponsorUserId } from "@/lib/sponsor";
import { env } from "@/lib/env";
import { getRepBySlug } from "@/lib/rep";

const hasDatabase = Boolean(env.databaseUrl);

describe.skipIf(!hasDatabase)("resolveSponsorUserId", () => {
  it("uses rep funnel context when slug is valid", async () => {
    const sofia = await getRepBySlug("sofia-r");
    const sponsorId = await resolveSponsorUserId("sofia-r");

    expect(sofia).not.toBeNull();
    expect(sponsorId).toBe(sofia?.userId);
  });

  it("falls back to Benjamin when rep slug is missing", async () => {
    const benjamin = await getRepBySlug(env.defaultSponsorSlug);
    const sponsorId = await resolveSponsorUserId(null);

    expect(benjamin).not.toBeNull();
    expect(sponsorId).toBe(benjamin?.userId);
  });

  it("falls back to Benjamin when rep slug is unknown", async () => {
    const benjamin = await getRepBySlug(env.defaultSponsorSlug);
    const sponsorId = await resolveSponsorUserId("unknown-rep-slug");

    expect(sponsorId).toBe(benjamin?.userId);
  });
});
