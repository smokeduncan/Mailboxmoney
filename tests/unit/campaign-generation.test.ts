import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import {
  GENERATION_ASSET_TYPES,
  MAX_CAMPAIGN_GENERATION_VARIANTS,
  GENERATION_DEFAULT_COMPLIANCE_STATUS,
  appendSmsGenerationMetadata,
  buildCampaignGenerationPrompt,
  buildGenerationRevisionSnapshot,
  buildSmsGenerationMetadata,
  scanUnsafeCampaignClaims,
  validateCampaignGenerationRequest,
  type ApprovedGenerationSources,
  type NormalizedCampaignGenerationRequest,
} from "@/lib/campaign/generation";
import {
  defaultCampaignGenerationProvider,
  generateCampaignAssets,
} from "@/lib/campaign/generate-service";

const hasDatabase = Boolean(env.databaseUrl);

const APPROVED_SOURCES: ApprovedGenerationSources = {
  knowledgeContext: "[product] Approved Product Sheet\nDocumented ingredients and use cases only.",
  knowledgeChunks: [
    {
      id: "chunk_1",
      docId: "doc_1",
      docTitle: "Approved Product Sheet",
      category: "product",
      content: "Documented ingredients and use cases only.",
      score: 0.92,
    },
  ],
  approvedClaims: [{ category: "product", claimText: "Results vary by individual." }],
  disclaimers: ["Income results vary. No earnings are guaranteed."],
  rebuttalSnippets: ["Curious is good — I can share approved product facts only."],
};

const BASE_REQUEST: NormalizedCampaignGenerationRequest = {
  assetType: "post",
  goal: "Introduce the funnel to warm leads",
  tone: "friendly",
  audience: "warm leads",
  variantCount: 1,
  funnelSlug: "benjamin-smokovich",
};

describe("campaign generation prompt builder", () => {
  for (const assetType of GENERATION_ASSET_TYPES) {
    it(`builds a ${assetType} template prompt`, () => {
      const prompt = buildCampaignGenerationPrompt(
        { ...BASE_REQUEST, assetType },
        APPROVED_SOURCES,
      );

      expect(prompt).toContain(`Campaign Studio draft generation`);
      expect(prompt).toContain(BASE_REQUEST.goal);
      expect(prompt).toContain("APPROVED KNOWLEDGE CONTEXT");
      expect(prompt).toContain("Documented ingredients and use cases only.");
      expect(prompt).toContain("APPROVED CLAIMS");
      expect(prompt).toContain("Results vary by individual.");
      expect(prompt).toContain("REQUIRED DISCLAIMERS");
      expect(prompt).toContain("Income results vary");
      expect(prompt).toContain("APPROVED REBUTTAL SNIPPETS");
      expect(prompt).toContain("STORAGE ONLY");
      expect(prompt).not.toContain("UNAPPROVED_SECRET_SNIPPET");
    });
  }

  it("uses approved source snippets only and excludes unapproved knowledge", () => {
    const prompt = buildCampaignGenerationPrompt(BASE_REQUEST, {
      ...APPROVED_SOURCES,
      knowledgeContext: "[product] Approved only\nSafe approved fact.",
    });

    expect(prompt).toContain("Safe approved fact.");
    expect(prompt).not.toContain("UNAPPROVED_SECRET_SNIPPET");
  });

  it("includes fallback guidance when no approved knowledge is indexed", () => {
    const prompt = buildCampaignGenerationPrompt(BASE_REQUEST, {
      ...APPROVED_SOURCES,
      knowledgeContext: "No approved knowledge sources are indexed yet. Do not invent product, income, or health claims.",
      knowledgeChunks: [],
    });

    expect(prompt).toContain("Do not invent product, income, or health claims.");
  });
});

describe("campaign generation validation", () => {
  it("rejects empty goals", () => {
    const result = validateCampaignGenerationRequest({
      assetType: "post",
      goal: "   ",
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("missing_goal");
  });

  it("rejects unsupported asset types", () => {
    const result = validateCampaignGenerationRequest({
      assetType: "qr",
      goal: "Generate a QR asset",
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("unsupported_asset_type");
  });

  it("rejects excessive variant counts", () => {
    const result = validateCampaignGenerationRequest({
      assetType: "email",
      goal: "Nurture sequence intro",
      variantCount: MAX_CAMPAIGN_GENERATION_VARIANTS + 1,
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("invalid_variant_count");
  });
});

describe("unsafe claim blocking", () => {
  it.each([
    ["guaranteed six-figure income in 30 days", "income_guarantee"],
    ["reach #1 rank and luxury lifestyle fast", "rank_lifestyle"],
    ["this product cures diabetes", "health_medical"],
    ["easy money with no work required", "easy_money"],
  ])("blocks unsafe claim text: %s", (text, code) => {
    const result = scanUnsafeCampaignClaims(text);
    expect(result.safe).toBe(false);
    expect(result.violations).toContain(code);
  });

  it("rejects unsafe goals before generation", () => {
    const result = validateCampaignGenerationRequest({
      assetType: "ad",
      goal: "Promise guaranteed results and easy money",
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("unsafe_claim_request");
  });
});

describe("SMS generation metadata", () => {
  it("requires consent and opt-out reminder metadata", () => {
    const metadata = buildSmsGenerationMetadata();

    expect(metadata.requiresActiveConsent).toBe(true);
    expect(metadata.draftOnly).toBe(true);
    expect(metadata.optOutReminder.toLowerCase()).toContain("stop");
    expect(metadata.optOutReminder.toLowerCase()).toContain("consent");
  });

  it("appends SMS metadata block to generated SMS content", async () => {
    const variants = await defaultCampaignGenerationProvider(
      buildCampaignGenerationPrompt(
        { ...BASE_REQUEST, assetType: "sms" },
        APPROVED_SOURCES,
      ),
      { ...BASE_REQUEST, assetType: "sms" },
    );

    expect(variants[0]?.content).toContain("SMS METADATA");
    expect(variants[0]?.content).toContain("requiresActiveConsent: true");
    expect(variants[0]?.content).toContain("draftOnly: true");
    expect(appendSmsGenerationMetadata("Hello there")).toContain("optOutReminder");
  });
});

describe.skipIf(!hasDatabase)("generated campaign asset persistence", () => {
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

  it("defaults generated compliance status to needs_review", () => {
    expect(GENERATION_DEFAULT_COMPLIANCE_STATUS).toBe("needs_review");
  });

  it("stores generated variants as needs_review campaign assets via mocked provider", async () => {
    const provider = async () => [
      {
        title: "Email draft v1",
        content: "Approved product info only. Results vary; no guarantees.",
      },
    ];

    const result = await generateCampaignAssets(
      "benjamin-smokovich",
      {
        assetType: "email",
        goal: "Follow up with engaged leads",
        audience: "engaged leads",
      },
      "test:generator",
      {
        provider,
        loadSources: async () => APPROVED_SOURCES,
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.assets).toHaveLength(1);
    expect(result.assets[0]?.complianceStatus).toBe("needs_review");
    expect(result.assets[0]?.complianceStatus).not.toBe("approved");
    createdAssetIds.push(result.assets[0]!.id);
  });

  it("creates no assets when any generated variant contains unsafe claims", async () => {
    const titles = ["Safe draft before unsafe", "Unsafe draft that should block all"];
    const provider = async () => [
      {
        title: titles[0],
        content: "Approved product info only. Results vary; no guarantees.",
      },
      {
        title: titles[1],
        content: "Join now for guaranteed six figure income.",
      },
    ];

    const result = await generateCampaignAssets(
      "benjamin-smokovich",
      {
        assetType: "email",
        goal: "Follow up with engaged leads",
        audience: "engaged leads",
        variantCount: 2,
      },
      "test:generator",
      {
        provider,
        loadSources: async () => APPROVED_SOURCES,
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("unsafe_generated_content");

    const persisted = await prisma.campaignAsset.findMany({
      where: { title: { in: titles } },
      select: { id: true },
    });
    expect(persisted).toHaveLength(0);
  });

  it("records generation revision snapshot metadata", () => {
    const snapshot = buildGenerationRevisionSnapshot({
      request: BASE_REQUEST,
      sources: APPROVED_SOURCES,
      safety: { safe: true, violations: [] },
    });

    expect(snapshot.generation.goal).toBe(BASE_REQUEST.goal);
    expect(snapshot.sourceSummary.approvedClaimCount).toBe(1);
    expect(snapshot.safety.safe).toBe(true);
  });
});
