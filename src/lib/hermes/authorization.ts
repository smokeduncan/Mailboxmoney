import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { logHermesAuthorizationChange } from "@/lib/hermes/audit";
import { buildDefaultManifestPayload } from "@/lib/hermes/defaults";
import { canManageHermesAuthorization, resolveHermesOwnerUserId } from "@/lib/hermes/owner";
import type {
  HermesAllowedActions,
  HermesAuthorizationManifest,
  HermesAuthorizationUpdateInput,
  HermesComplianceSettings,
  HermesIntegrationPermissions,
  HermesLimits,
} from "@/lib/hermes/types";
import { validateAuthorizationUpdate } from "@/lib/hermes/validate";

type HermesAuthorizationRow = {
  id: string;
  ownerUserId: string;
  allowedActions: Prisma.JsonValue;
  limits: Prisma.JsonValue;
  complianceSettings: Prisma.JsonValue;
  integrationPermissions: Prisma.JsonValue;
  revokedAt: Date | null;
  revokedBy: string | null;
  revocationReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  owner?: { name: string };
};

function asAllowedActions(value: Prisma.JsonValue): HermesAllowedActions {
  const defaults = buildDefaultManifestPayload().allowedActions;
  return { ...defaults, ...(value as HermesAllowedActions) };
}

function asLimits(value: Prisma.JsonValue): HermesLimits {
  return value as HermesLimits;
}

function asComplianceSettings(value: Prisma.JsonValue): HermesComplianceSettings {
  return value as HermesComplianceSettings;
}

function asIntegrationPermissions(value: Prisma.JsonValue): HermesIntegrationPermissions {
  return value as HermesIntegrationPermissions;
}

export function mapHermesAuthorizationRow(row: HermesAuthorizationRow): HermesAuthorizationManifest {
  const isRevoked = Boolean(row.revokedAt);

  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    ownerName: row.owner?.name ?? "Owner",
    allowedActions: asAllowedActions(row.allowedActions),
    limits: asLimits(row.limits),
    complianceSettings: asComplianceSettings(row.complianceSettings),
    integrationPermissions: asIntegrationPermissions(row.integrationPermissions),
    revokedAt: row.revokedAt?.toISOString() ?? null,
    revokedBy: row.revokedBy,
    revocationReason: row.revocationReason,
    isRevoked,
    executionEnabled: !isRevoked,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function ensureHermesAuthorization(ownerUserId: string): Promise<HermesAuthorizationManifest> {
  const existing = await prisma.hermesAuthorization.findUnique({
    where: { ownerUserId },
    include: { owner: { select: { name: true } } },
  });

  if (existing) {
    return mapHermesAuthorizationRow(existing);
  }

  const defaults = buildDefaultManifestPayload();
  let created: HermesAuthorizationRow;

  try {
    created = await prisma.hermesAuthorization.upsert({
      where: { ownerUserId },
      create: {
        ownerUserId,
        allowedActions: defaults.allowedActions,
        limits: defaults.limits,
        complianceSettings: defaults.complianceSettings,
        integrationPermissions: defaults.integrationPermissions,
      },
      update: {},
      include: { owner: { select: { name: true } } },
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
      throw error;
    }

    created = await prisma.hermesAuthorization.findUniqueOrThrow({
      where: { ownerUserId },
      include: { owner: { select: { name: true } } },
    });
  }

  return mapHermesAuthorizationRow(created);
}

export async function getHermesAuthorizationForRep(repSlug: string): Promise<{
  manifest: HermesAuthorizationManifest;
  canManage: boolean;
} | null> {
  const ownerUserId = await resolveHermesOwnerUserId(repSlug);
  if (!ownerUserId) return null;

  const [manifest, canManage] = await Promise.all([
    ensureHermesAuthorization(ownerUserId),
    canManageHermesAuthorization(repSlug),
  ]);

  return { manifest, canManage };
}

export async function updateHermesAuthorizationForRep(
  repSlug: string,
  input: HermesAuthorizationUpdateInput,
  actorName: string,
): Promise<
  | { ok: true; manifest: HermesAuthorizationManifest }
  | { ok: false; status: number; error: string; details?: Array<{ field: string; message: string }> }
> {
  const canManage = await canManageHermesAuthorization(repSlug);
  if (!canManage) {
    return { ok: false, status: 403, error: "Only the org owner can update Hermes authorization." };
  }

  const ownerUserId = await resolveHermesOwnerUserId(repSlug);
  if (!ownerUserId) {
    return { ok: false, status: 404, error: "Owner not found." };
  }

  const current = await ensureHermesAuthorization(ownerUserId);
  const errors = validateAuthorizationUpdate(
    {
      allowedActions: current.allowedActions,
      limits: current.limits,
      complianceSettings: current.complianceSettings,
      integrationPermissions: current.integrationPermissions,
    },
    input,
  );

  if (errors.length > 0) {
    return { ok: false, status: 400, error: "Invalid Hermes authorization update.", details: errors };
  }

  const data: Prisma.HermesAuthorizationUpdateInput = {};

  if (input.allowedActions) {
    data.allowedActions = { ...current.allowedActions, ...input.allowedActions };
  }

  if (input.limits) {
    data.limits = { ...current.limits, ...input.limits };
  }

  if (input.complianceSettings) {
    data.complianceSettings = { ...current.complianceSettings, ...input.complianceSettings };
  }

  if (input.integrationPermissions) {
    data.integrationPermissions = {
      ...current.integrationPermissions,
      ...input.integrationPermissions,
      nas: {
        ...current.integrationPermissions.nas,
        ...input.integrationPermissions.nas,
      },
    };
  }

  if (input.revoked === true) {
    data.revokedAt = new Date();
    data.revokedBy = actorName;
    data.revocationReason = input.revocationReason?.trim() || "Revoked by owner.";
  } else if (input.revoked === false) {
    data.revokedAt = null;
    data.revokedBy = null;
    data.revocationReason = null;
  }

  const updated = await prisma.hermesAuthorization.update({
    where: { ownerUserId },
    data,
    include: { owner: { select: { name: true } } },
  });

  if (input.revoked === true) {
    await logHermesAuthorizationChange({
      ownerUserId,
      actor: actorName,
      repSlug,
      eventType: "authorization.revoked",
      revocationReason: input.revocationReason?.trim() || "Revoked by owner.",
    });
  } else if (input.revoked === false) {
    await logHermesAuthorizationChange({
      ownerUserId,
      actor: actorName,
      repSlug,
      eventType: "authorization.restored",
    });
  }

  return { ok: true, manifest: mapHermesAuthorizationRow(updated) };
}

export async function seedHermesAuthorizationForOwner(ownerUserId: string): Promise<HermesAuthorizationManifest> {
  return ensureHermesAuthorization(ownerUserId);
}
