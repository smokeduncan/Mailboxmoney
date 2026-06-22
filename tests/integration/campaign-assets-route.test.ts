/** @vitest-environment node */
import "./load-env";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as GET_ASSETS, POST as POST_ASSETS } from "@/app/api/campaign/assets/route";
import { GET as GET_ASSET, PUT as PUT_ASSET } from "@/app/api/campaign/assets/[id]/route";
import { POST as POST_ARCHIVE } from "@/app/api/campaign/assets/[id]/archive/route";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { DEFAULT_SPONSOR_SLUG } from "../../prisma/seed";

const hasDatabase = Boolean(env.databaseUrl);

const mockSession = {
  repSlug: DEFAULT_SPONSOR_SLUG,
  displayName: "Benjamin Smokovich",
};

vi.mock("@/lib/dashboard-auth", () => ({
  getDashboardSession: vi.fn(async () => mockSession),
  getDashboardSessionForApiRequest: vi.fn(async () => mockSession),
  getDashboardSessionFromBearerHeaders: vi.fn(async () => null),
}));

describe.skipIf(!hasDatabase)("campaign asset API", () => {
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

  it("creates, reads, updates, and archives assets through dashboard-auth routes", async () => {
    const createResponse = await POST_ASSETS(
      new Request("http://localhost/api/campaign/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "SMS nurture draft",
          assetType: "sms",
          content: "Quick check-in message for warm leads.",
          targetAudience: "warm leads",
          complianceStatus: "draft",
        }),
      }),
    );

    expect(createResponse.status).toBe(201);
    const createdJson = (await createResponse.json()) as { asset: { id: string } };
    createdAssetIds.push(createdJson.asset.id);

    const listResponse = await GET_ASSETS(new Request("http://localhost/api/campaign/assets?scope=rep"));
    expect(listResponse.status).toBe(200);
    const listJson = (await listResponse.json()) as { assets: Array<{ id: string }> };
    expect(listJson.assets.some((asset) => asset.id === createdJson.asset.id)).toBe(true);

    const getResponse = await GET_ASSET(new Request("http://localhost/api/campaign/assets/x"), {
      params: Promise.resolve({ id: createdJson.asset.id }),
    });
    expect(getResponse.status).toBe(200);

    const updateResponse = await PUT_ASSET(
      new Request("http://localhost/api/campaign/assets/x", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "SMS nurture draft v2",
          complianceStatus: "needs_review",
        }),
      }),
      { params: Promise.resolve({ id: createdJson.asset.id }) },
    );
    expect(updateResponse.status).toBe(200);

    const archiveResponse = await POST_ARCHIVE(
      new Request("http://localhost/api/campaign/assets/x/archive", { method: "POST" }),
      { params: Promise.resolve({ id: createdJson.asset.id }) },
    );
    expect(archiveResponse.status).toBe(200);
    const archiveJson = (await archiveResponse.json()) as { asset: { complianceStatus: string } };
    expect(archiveJson.asset.complianceStatus).toBe("archived");
  });

  it("rejects unauthenticated access", async () => {
    const { getDashboardSessionForApiRequest } = await import("@/lib/dashboard-auth");
    vi.mocked(getDashboardSessionForApiRequest).mockResolvedValueOnce(null);

    const response = await GET_ASSETS(new Request("http://localhost/api/campaign/assets"));
    expect(response.status).toBe(401);
  });
});
