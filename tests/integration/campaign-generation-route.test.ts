/** @vitest-environment node */
import "./load-env";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as POST_GENERATE } from "@/app/api/campaign/generate/route";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { DEFAULT_SPONSOR_SLUG } from "../../prisma/seed";
import type { ApprovedGenerationSources } from "@/lib/campaign/generation";

const hasDatabase = Boolean(env.databaseUrl);

const mockSession = {
  repSlug: DEFAULT_SPONSOR_SLUG,
  displayName: "Benjamin Smokovich",
};

const APPROVED_SOURCES: ApprovedGenerationSources = {
  knowledgeContext: "[disclaimer] Income Disclaimer\nResults vary.",
  knowledgeChunks: [],
  approvedClaims: [{ category: "disclaimer", claimText: "No guaranteed earnings." }],
  disclaimers: ["Income results vary."],
  rebuttalSnippets: ["Share approved facts only."],
};

vi.mock("@/lib/rag", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rag")>();
  return {
    ...actual,
    retrieveContext: vi.fn(async () => ({
      ok: true as const,
      context: APPROVED_SOURCES.knowledgeContext,
      chunks: APPROVED_SOURCES.knowledgeChunks,
      fallback: null,
    })),
  };
});

vi.mock("@/lib/dashboard-auth", () => ({
  getDashboardSession: vi.fn(async () => mockSession),
  getDashboardSessionForApiRequest: vi.fn(async () => mockSession),
  getDashboardSessionFromBearerHeaders: vi.fn(async () => null),
}));

vi.mock("@/lib/integrations/nas-connector", () => ({
  getNasConnector: vi.fn(() => {
    throw new Error("Nas connector must not be called during campaign generation");
  }),
}));

describe.skipIf(!hasDatabase)("campaign generation API", () => {
  const createdAssetIds: string[] = [];
  const fetchSpy = vi.spyOn(globalThis, "fetch");

  afterEach(async () => {
    fetchSpy.mockClear();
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

  it("requires dashboard auth", async () => {
    const { getDashboardSessionForApiRequest } = await import("@/lib/dashboard-auth");
    vi.mocked(getDashboardSessionForApiRequest).mockResolvedValueOnce(null);

    const response = await POST_GENERATE(
      new Request("http://localhost/api/campaign/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetType: "post", goal: "Warm lead intro" }),
      }),
    );

    expect(response.status).toBe(401);
  });

  it("creates needs_review campaign assets scoped to the authenticated rep", async () => {
    const response = await POST_GENERATE(
      new Request("http://localhost/api/campaign/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetType: "post",
          goal: "Introduce the product funnel to warm leads",
          tone: "friendly",
          audience: "warm leads",
          variantCount: 2,
          funnelSlug: DEFAULT_SPONSOR_SLUG,
        }),
      }),
    );

    expect(response.status).toBe(201);
    const json = (await response.json()) as {
      assets: Array<{
        id: string;
        title: string;
        assetType: string;
        content: string;
        targetAudience: string | null;
        funnelSlug: string;
        complianceStatus: string;
        createdBy: string;
        updatedBy: string;
      }>;
      draftOnly: boolean;
    };

    expect(json.draftOnly).toBe(true);
    expect(json.assets).toHaveLength(2);
    for (const asset of json.assets) {
      createdAssetIds.push(asset.id);
      expect(asset.complianceStatus).toBe("needs_review");
      expect(asset.assetType).toBe("post");
      expect(asset.targetAudience).toBe("warm leads");
      expect(asset.funnelSlug).toBe(DEFAULT_SPONSOR_SLUG);
      expect(asset.createdBy).toContain("rep:");
      expect(asset.updatedBy).toContain("rep:");
    }

    const revisions = await prisma.campaignAssetRevision.findMany({
      where: { assetId: { in: createdAssetIds } },
    });
    expect(revisions.some((revision) => revision.revisionType === "generated")).toBe(true);
  });

  it("refuses unsafe prompts and creates no campaign assets", async () => {
    const beforeCount = await prisma.campaignAsset.count();

    const response = await POST_GENERATE(
      new Request("http://localhost/api/campaign/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetType: "ad",
          goal: "Promise guaranteed results and easy money with no work required",
        }),
      }),
    );

    expect(response.status).toBe(400);
    const afterCount = await prisma.campaignAsset.count();
    expect(afterCount).toBe(beforeCount);
  });

  it("does not send, publish, launch ads, call Nas, or hit external platforms", async () => {
    const { getNasConnector } = await import("@/lib/integrations/nas-connector");

    const response = await POST_GENERATE(
      new Request("http://localhost/api/campaign/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetType: "sms",
          goal: "Draft a consent-aware check-in for warm leads",
          audience: "warm leads",
        }),
      }),
    );

    expect(response.status).toBe(201);
    const json = (await response.json()) as { assets: Array<{ id: string; content: string }> };
    for (const asset of json.assets) {
      createdAssetIds.push(asset.id);
      expect(asset.content).toContain("SMS METADATA");
      expect(asset.content).toContain("requiresActiveConsent: true");
    }

    expect(getNasConnector).not.toHaveBeenCalled();

    const externalCalls = fetchSpy.mock.calls.filter(([url]) => {
      const target = String(url);
      return /zapier|facebook\.com|googleads|twilio|mailgun|sendgrid|nas\.io/i.test(target);
    });
    expect(externalCalls).toHaveLength(0);
  });
});
