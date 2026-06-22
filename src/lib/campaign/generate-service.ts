import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { listRebuttals } from "@/lib/rebuttal";
import { retrieveContext } from "@/lib/rag";
import { getRepBySlug } from "@/lib/rep";
import { resolveHermesOwnerUserId } from "@/lib/hermes/owner";
import { collectOrgUserIds } from "@/lib/dashboard/tree";
import type { CampaignAssetView } from "@/lib/campaign/assets";
import {
  appendSmsGenerationMetadata,
  buildCampaignGenerationPrompt,
  buildGenerationRevisionSnapshot,
  GENERATION_DEFAULT_COMPLIANCE_STATUS,
  scanUnsafeCampaignClaims,
  validateCampaignGenerationRequest,
  type CampaignDraftVariant,
  type CampaignGenerationRequest,
  type NormalizedCampaignGenerationRequest,
  type ApprovedGenerationSources,
} from "@/lib/campaign/generation";

export type CampaignGenerationProvider = (
  prompt: string,
  request: NormalizedCampaignGenerationRequest,
) => Promise<CampaignDraftVariant[]>;

export type CampaignGenerationDeps = {
  provider?: CampaignGenerationProvider;
  loadSources?: (goal: string) => Promise<ApprovedGenerationSources>;
};

function mapAssetRow(
  asset: {
    id: string;
    ownerUserId: string;
    repProfileId: string;
    funnelSlug: string;
    title: string;
    assetType: CampaignAssetView["assetType"];
    content: string;
    targetAudience: string | null;
    complianceStatus: CampaignAssetView["complianceStatus"];
    createdBy: string;
    updatedBy: string;
    createdAt: Date;
    updatedAt: Date;
    repProfile: { displayName: string; slug: string };
  },
): CampaignAssetView {
  return {
    id: asset.id,
    ownerUserId: asset.ownerUserId,
    repProfileId: asset.repProfileId,
    funnelSlug: asset.funnelSlug,
    repDisplayName: asset.repProfile.displayName,
    title: asset.title,
    assetType: asset.assetType,
    content: asset.content,
    targetAudience: asset.targetAudience,
    complianceStatus: asset.complianceStatus,
    createdBy: asset.createdBy,
    updatedBy: asset.updatedBy,
    createdAt: asset.createdAt.toISOString(),
    updatedAt: asset.updatedAt.toISOString(),
  };
}

export async function loadApprovedGenerationSources(goal: string): Promise<ApprovedGenerationSources> {
  const [retrieval, approvedClaims, disclaimerDocs, rebuttals] = await Promise.all([
    retrieveContext(goal, 5),
    prisma.approvedClaim.findMany({
      where: { active: true },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: { category: true, claimText: true },
    }),
    prisma.knowledgeDoc.findMany({
      where: { category: "disclaimer" },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { title: true, content: true },
    }),
    listRebuttals(),
  ]);

  return {
    knowledgeContext: retrieval.context,
    knowledgeChunks: retrieval.chunks,
    approvedClaims,
    disclaimers: disclaimerDocs.map((doc) => `${doc.title}: ${doc.content}`),
    rebuttalSnippets: rebuttals.slice(0, 5).map((item) => `${item.title}: ${item.script}`),
  };
}

export function defaultCampaignGenerationProvider(
  prompt: string,
  request: NormalizedCampaignGenerationRequest,
): Promise<CampaignDraftVariant[]> {
  const variants: CampaignDraftVariant[] = [];

  for (let index = 0; index < request.variantCount; index += 1) {
    const variantNumber = index + 1;
    const title = `${request.assetType} draft v${variantNumber}`;
    let content = [
      `${request.goal}`,
      "",
      `Tone: ${request.tone}`,
      `Audience: ${request.audience}`,
      "",
      "Draft grounded in approved sources only. Results vary; no guarantees.",
    ].join("\n");

    if (request.assetType === "sms") {
      content = appendSmsGenerationMetadata(content);
    }

    if (!prompt.includes("UNAPPROVED")) {
      content = `${content}\n\n[Generated from approved context in prompt]`;
    }

    variants.push({ title, content });
  }

  return Promise.resolve(variants);
}

export type CampaignGenerationResult =
  | { ok: true; assets: CampaignAssetView[] }
  | { ok: false; error: string; code: string };

export async function generateCampaignAssets(
  repSlug: string,
  input: CampaignGenerationRequest,
  actor: string,
  deps: CampaignGenerationDeps = {},
): Promise<CampaignGenerationResult> {
  const validation = validateCampaignGenerationRequest(input);
  if (!validation.ok) return validation;

  const rep = await getRepBySlug(repSlug);
  if (!rep) {
    return { ok: false, code: "rep_not_found", error: "Rep not found" };
  }

  const ownerUserId = (await resolveHermesOwnerUserId(repSlug)) ?? rep.userId;
  const loadSources = deps.loadSources ?? loadApprovedGenerationSources;
  const sources = await loadSources(validation.request.goal);
  const prompt = buildCampaignGenerationPrompt(validation.request, sources);
  const provider = deps.provider ?? defaultCampaignGenerationProvider;
  const drafts = await provider(prompt, validation.request);

  const draftSafety = drafts.map((draft) =>
    scanUnsafeCampaignClaims(`${validation.request.goal}\n${draft.content}`),
  );
  const unsafeIndex = draftSafety.findIndex((safety) => !safety.safe);
  if (unsafeIndex !== -1) {
    return {
      ok: false,
      code: "unsafe_generated_content",
      error: `Generated variant ${unsafeIndex + 1} contains unsupported claims: ${draftSafety[unsafeIndex]!.violations.join(", ")}`,
    };
  }

  const createdAssets = await prisma.$transaction(async (tx) => {
    const assets: CampaignAssetView[] = [];

    for (const [index, draft] of drafts.entries()) {
      const asset = await tx.campaignAsset.create({
        data: {
          ownerUserId,
          repProfileId: rep.id,
          funnelSlug: validation.request.funnelSlug ?? rep.slug,
          title: draft.title,
          assetType: validation.request.assetType,
          content: draft.content,
          targetAudience: validation.request.audience,
          complianceStatus: GENERATION_DEFAULT_COMPLIANCE_STATUS,
          createdBy: actor,
          updatedBy: actor,
        },
        include: { repProfile: { select: { displayName: true, slug: true } } },
      });

      await tx.campaignAssetRevision.create({
        data: {
          assetId: asset.id,
          revisionType: "generated",
          complianceStatus: asset.complianceStatus,
          snapshot: buildGenerationRevisionSnapshot({
            request: validation.request,
            sources,
            safety: draftSafety[index]!,
          }) as Prisma.InputJsonValue,
          changedBy: actor,
          notes: "Campaign asset generated for compliance review",
        },
      });

      assets.push(mapAssetRow(asset));
    }

    return assets;
  });

  return { ok: true, assets: createdAssets };
}

export async function countCampaignAssetsForOwner(ownerUserId: string): Promise<number> {
  return prisma.campaignAsset.count({ where: { ownerUserId } });
}

export async function resolveCampaignOwnerUserId(repSlug: string): Promise<string | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;
  return (await resolveHermesOwnerUserId(repSlug)) ?? rep.userId;
}

export async function collectCampaignOrgRepProfileIds(repSlug: string): Promise<string[]> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return [];
  const orgUserIds = await collectOrgUserIds(rep.userId);
  const profiles = await prisma.repProfile.findMany({
    where: { userId: { in: orgUserIds } },
    select: { id: true },
  });
  return profiles.map((profile) => profile.id);
}
