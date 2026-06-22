/** @vitest-environment node */
import "./load-env";
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  archiveCampaignAsset,
  createCampaignAsset,
  getCampaignAsset,
  listCampaignAssetRevisions,
  listCampaignAssets,
  updateCampaignAsset,
} from "@/lib/campaign/assets";
import { env } from "@/lib/env";
import { DEFAULT_SPONSOR_SLUG } from "../../prisma/seed";

const hasDatabase = Boolean(env.databaseUrl);
const REP_SLUG = DEFAULT_SPONSOR_SLUG;

describe.skipIf(!hasDatabase)("campaign asset service", () => {
  const createdAssetIds: string[] = [];

  afterEach(async () => {
    if (createdAssetIds.length > 0) {
      await prisma.campaignAssetRevision.deleteMany({
        where: { assetId: { in: createdAssetIds } },
      });
      await prisma.campaignAsset.deleteMany({
        where: { id: { in: createdAssetIds } },
      });
      createdAssetIds.length = 0;
    }
  });

  it("creates, lists, updates, and archives assets with revision history", async () => {
    const created = await createCampaignAsset(
      REP_SLUG,
      {
        title: "Welcome email draft",
        assetType: "email",
        content: "Thanks for joining our community.",
        targetAudience: "new funnel leads",
        funnelSlug: REP_SLUG,
      },
      "test:owner",
    );

    expect(created).toBeTruthy();
    if (!created) return;
    createdAssetIds.push(created.id);

    expect(created.complianceStatus).toBe("draft");
    expect(created.funnelSlug).toBe(REP_SLUG);

    const listed = await listCampaignAssets(REP_SLUG, { scope: "rep", assetType: "email" });
    expect(listed?.assets.some((asset) => asset.id === created.id)).toBe(true);

    const fetched = await getCampaignAsset(REP_SLUG, created.id);
    expect(fetched?.title).toBe("Welcome email draft");

    const updated = await updateCampaignAsset(
      REP_SLUG,
      created.id,
      {
        title: "Welcome email v2",
        complianceStatus: "needs_review",
      },
      "test:owner",
    );

    expect(updated?.title).toBe("Welcome email v2");
    expect(updated?.complianceStatus).toBe("needs_review");

    const archived = await archiveCampaignAsset(REP_SLUG, created.id, "test:owner");
    expect(archived?.complianceStatus).toBe("archived");

    const revisions = await listCampaignAssetRevisions(REP_SLUG, created.id);
    expect(revisions?.length).toBeGreaterThanOrEqual(3);
    expect(revisions?.some((revision) => revision.revisionType === "created")).toBe(true);
    expect(revisions?.some((revision) => revision.revisionType === "archived")).toBe(true);
  });

  it("scopes assets to the organization", async () => {
    const created = await createCampaignAsset(
      REP_SLUG,
      {
        title: "Org scoped asset",
        assetType: "post",
        content: "Org post body",
      },
      "test:owner",
    );

    expect(created).toBeTruthy();
    if (!created) return;
    createdAssetIds.push(created.id);

    const orgList = await listCampaignAssets(REP_SLUG, { scope: "org" });
    expect(orgList?.assets.some((asset) => asset.id === created.id)).toBe(true);

    const missing = await getCampaignAsset("unknown-rep-slug", created.id);
    expect(missing).toBeNull();
  });
});
