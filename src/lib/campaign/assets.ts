import type { CampaignAsset, CampaignAssetType, CampaignComplianceStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { collectOrgUserIds } from "@/lib/dashboard/tree";
import { resolveHermesOwnerUserId } from "@/lib/hermes/owner";
import { getRepBySlug } from "@/lib/rep";
import type { CampaignListScope } from "@/lib/campaign/types";

export type CampaignAssetView = {
  id: string;
  ownerUserId: string;
  repProfileId: string;
  funnelSlug: string;
  repDisplayName: string;
  title: string;
  assetType: CampaignAssetType;
  content: string;
  targetAudience: string | null;
  complianceStatus: CampaignComplianceStatus;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateCampaignAssetInput = {
  title: string;
  assetType: CampaignAssetType;
  content: string;
  targetAudience?: string | null;
  funnelSlug?: string | null;
  complianceStatus?: CampaignComplianceStatus;
};

export type UpdateCampaignAssetInput = {
  title?: string;
  assetType?: CampaignAssetType;
  content?: string;
  targetAudience?: string | null;
  funnelSlug?: string | null;
  complianceStatus?: CampaignComplianceStatus;
};

type CampaignAssetWithRep = CampaignAsset & {
  repProfile: { displayName: string; slug: string };
};

function mapCampaignAsset(asset: CampaignAssetWithRep): CampaignAssetView {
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

function buildSnapshot(asset: CampaignAsset): Prisma.InputJsonValue {
  return {
    title: asset.title,
    assetType: asset.assetType,
    content: asset.content,
    targetAudience: asset.targetAudience,
    funnelSlug: asset.funnelSlug,
    complianceStatus: asset.complianceStatus,
  };
}

async function recordCampaignAssetRevision(input: {
  asset: CampaignAsset;
  revisionType: "created" | "updated" | "status_changed" | "archived";
  changedBy: string;
  notes?: string | null;
  previousStatus?: CampaignComplianceStatus | null;
}) {
  await prisma.campaignAssetRevision.create({
    data: {
      assetId: input.asset.id,
      revisionType: input.revisionType,
      complianceStatus: input.asset.complianceStatus,
      snapshot: buildSnapshot(input.asset),
      changedBy: input.changedBy,
      notes:
        input.notes ??
        (input.previousStatus && input.previousStatus !== input.asset.complianceStatus
          ? `Status changed from ${input.previousStatus} to ${input.asset.complianceStatus}`
          : null),
    },
  });
}

async function resolveOrgRepProfileIds(repSlug: string): Promise<{
  repProfileId: string;
  ownerUserId: string;
  orgRepProfileIds: string[];
} | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const ownerUserId = (await resolveHermesOwnerUserId(repSlug)) ?? rep.userId;
  const orgUserIds = await collectOrgUserIds(rep.userId);
  const profiles = await prisma.repProfile.findMany({
    where: { userId: { in: orgUserIds } },
    select: { id: true },
  });

  return {
    repProfileId: rep.id,
    ownerUserId,
    orgRepProfileIds: profiles.map((profile) => profile.id),
  };
}

export async function createCampaignAsset(
  repSlug: string,
  input: CreateCampaignAssetInput,
  actor: string,
): Promise<CampaignAssetView | null> {
  const scope = await resolveOrgRepProfileIds(repSlug);
  if (!scope) return null;

  const asset = await prisma.campaignAsset.create({
    data: {
      ownerUserId: scope.ownerUserId,
      repProfileId: scope.repProfileId,
      funnelSlug: input.funnelSlug?.trim() || repSlug,
      title: input.title.trim(),
      assetType: input.assetType,
      content: input.content,
      targetAudience: input.targetAudience?.trim() || null,
      complianceStatus: input.complianceStatus ?? "draft",
      createdBy: actor,
      updatedBy: actor,
    },
    include: { repProfile: { select: { displayName: true, slug: true } } },
  });

  await recordCampaignAssetRevision({
    asset,
    revisionType: "created",
    changedBy: actor,
    notes: "Campaign asset created",
  });

  return mapCampaignAsset(asset);
}

export async function listCampaignAssets(
  repSlug: string,
  filters?: {
    scope?: CampaignListScope;
    status?: CampaignComplianceStatus;
    assetType?: CampaignAssetType;
    includeArchived?: boolean;
  },
): Promise<{ repSlug: string; assets: CampaignAssetView[] } | null> {
  const scope = await resolveOrgRepProfileIds(repSlug);
  if (!scope) return null;

  const listScope = filters?.scope ?? "org";
  const where: Prisma.CampaignAssetWhereInput = {
    ownerUserId: scope.ownerUserId,
    ...(listScope === "rep"
      ? { repProfileId: scope.repProfileId }
      : { repProfileId: { in: scope.orgRepProfileIds } }),
  };

  if (filters?.status) {
    where.complianceStatus = filters.status;
  } else if (!filters?.includeArchived) {
    where.complianceStatus = { not: "archived" };
  }

  if (filters?.assetType) {
    where.assetType = filters.assetType;
  }

  const assets = await prisma.campaignAsset.findMany({
    where,
    include: { repProfile: { select: { displayName: true, slug: true } } },
    orderBy: { updatedAt: "desc" },
  });

  return {
    repSlug,
    assets: assets.map(mapCampaignAsset),
  };
}

async function getScopedCampaignAsset(
  repSlug: string,
  assetId: string,
): Promise<CampaignAssetWithRep | null> {
  const scope = await resolveOrgRepProfileIds(repSlug);
  if (!scope) return null;

  return prisma.campaignAsset.findFirst({
    where: {
      id: assetId,
      ownerUserId: scope.ownerUserId,
      repProfileId: { in: scope.orgRepProfileIds },
    },
    include: { repProfile: { select: { displayName: true, slug: true } } },
  });
}

export async function getCampaignAsset(
  repSlug: string,
  assetId: string,
): Promise<CampaignAssetView | null> {
  const asset = await getScopedCampaignAsset(repSlug, assetId);
  return asset ? mapCampaignAsset(asset) : null;
}

export async function updateCampaignAsset(
  repSlug: string,
  assetId: string,
  input: UpdateCampaignAssetInput,
  actor: string,
): Promise<CampaignAssetView | null> {
  const existing = await getScopedCampaignAsset(repSlug, assetId);
  if (!existing) return null;
  if (existing.complianceStatus === "archived") return null;

  const previousStatus = existing.complianceStatus;
  const nextStatus = input.complianceStatus ?? existing.complianceStatus;
  if (nextStatus === "archived") return null;

  const asset = await prisma.campaignAsset.update({
    where: { id: existing.id },
    data: {
      title: input.title?.trim() ?? existing.title,
      assetType: input.assetType ?? existing.assetType,
      content: input.content ?? existing.content,
      targetAudience:
        input.targetAudience === undefined
          ? existing.targetAudience
          : input.targetAudience?.trim() || null,
      funnelSlug: input.funnelSlug?.trim() || existing.funnelSlug,
      complianceStatus: nextStatus,
      updatedBy: actor,
    },
    include: { repProfile: { select: { displayName: true, slug: true } } },
  });

  await recordCampaignAssetRevision({
    asset,
    revisionType: previousStatus !== asset.complianceStatus ? "status_changed" : "updated",
    changedBy: actor,
    previousStatus,
  });

  return mapCampaignAsset(asset);
}

export async function archiveCampaignAsset(
  repSlug: string,
  assetId: string,
  actor: string,
): Promise<CampaignAssetView | null> {
  const existing = await getScopedCampaignAsset(repSlug, assetId);
  if (!existing) return null;
  if (existing.complianceStatus === "archived") {
    return mapCampaignAsset(existing);
  }

  const previousStatus = existing.complianceStatus;
  const asset = await prisma.campaignAsset.update({
    where: { id: existing.id },
    data: {
      complianceStatus: "archived",
      updatedBy: actor,
    },
    include: { repProfile: { select: { displayName: true, slug: true } } },
  });

  await recordCampaignAssetRevision({
    asset,
    revisionType: "archived",
    changedBy: actor,
    previousStatus,
    notes: "Campaign asset archived",
  });

  return mapCampaignAsset(asset);
}

export async function listCampaignAssetRevisions(repSlug: string, assetId: string) {
  const asset = await getScopedCampaignAsset(repSlug, assetId);
  if (!asset) return null;

  const revisions = await prisma.campaignAssetRevision.findMany({
    where: { assetId: asset.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return revisions.map((revision) => ({
    id: revision.id,
    revisionType: revision.revisionType,
    complianceStatus: revision.complianceStatus,
    snapshot: revision.snapshot,
    changedBy: revision.changedBy,
    notes: revision.notes,
    createdAt: revision.createdAt.toISOString(),
  }));
}
