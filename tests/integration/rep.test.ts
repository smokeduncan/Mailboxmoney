/** @vitest-environment node */
import "./load-env";
import { describe, expect, it } from "vitest";
import { env } from "@/lib/env";
import {
  getDefaultSponsorRep,
  getRepBySlug,
  getRepDownline,
  resolveRepBySlug,
} from "@/lib/rep";

const hasDatabase = Boolean(env.databaseUrl);

describe.skipIf(!hasDatabase)("rep profiles (database)", () => {
  it("returns null for unknown slug", async () => {
    const rep = await getRepBySlug("does-not-exist-slug");
    expect(rep).toBeNull();
  });

  it("resolves Benjamin Smokovich by slug", async () => {
    const rep = await getRepBySlug("benjamin-smokovich");

    expect(rep).not.toBeNull();
    expect(rep?.displayName).toBe("Benjamin Smokovich");
    expect(rep?.slug).toBe("benjamin-smokovich");
    expect(rep?.sponsor).toBeNull();
  });

  it("resolves default sponsor from env", async () => {
    const rep = await getDefaultSponsorRep();

    expect(rep).not.toBeNull();
    expect(rep?.slug).toBe(env.defaultSponsorSlug);
  });

  it("falls back to default sponsor when slug is unknown", async () => {
    const rep = await resolveRepBySlug("missing-rep");

    expect(rep).not.toBeNull();
    expect(rep?.slug).toBe(env.defaultSponsorSlug);
  });

  it("queries direct downline for Benjamin", async () => {
    const downline = await getRepDownline("benjamin-smokovich");

    expect(downline).not.toBeNull();
    expect(downline?.length).toBeGreaterThanOrEqual(2);

    const slugs = downline?.map((member) => member.slug).sort();
    expect(slugs).toContain("diego-m");
    expect(slugs).toContain("sofia-r");
  });

  it("queries nested downline under Sofia", async () => {
    const downline = await getRepDownline("sofia-r");

    expect(downline).not.toBeNull();
    const slugs = downline?.map((member) => member.slug).sort();
    expect(slugs).toContain("aisha-k");
    expect(slugs).toContain("marcus-l");
  });

  it("links Sofia to Benjamin as sponsor", async () => {
    const sofia = await getRepBySlug("sofia-r");

    expect(sofia?.sponsor?.slug).toBe("benjamin-smokovich");
    expect(sofia?.sponsor?.name).toBe("Benjamin Smokovich");
  });
});
