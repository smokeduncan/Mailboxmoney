import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import {
  getNasConnector,
  syncNasIntegrationConnectionHealth,
  toPublicNasHealth,
} from "@/lib/integrations/nas-connector";
import { buildNasCredentialMetadata } from "@/lib/integrations/nas-credentials";
import { getRepBySlug } from "@/lib/rep";
import { listRebuttals } from "@/lib/rebuttal";
import { collectOrgUserIds } from "@/lib/dashboard/tree";

export type AiCallSummary = {
  id: string;
  phone: string;
  status: string;
  outcome: string | null;
  disposition: string | null;
  durationSec: number | null;
  transcriptSummary: string | null;
  rebuttalIds: string[];
  scheduledAt: string;
  startedAt: string | null;
  completedAt: string | null;
  sessionId: string;
  leadProfileId: string | null;
  nextStep: string | null;
};

export type CallsSummaryResult = {
  total: number;
  completed: number;
  inProgress: number;
  scheduled: number;
  drafts: number;
  failed: number;
  cancelled: number;
  recent: AiCallSummary[];
};

export type RebuttalPanelItem = {
  id: string;
  title: string;
  tags: string[];
  script: string;
  usageCount: number;
};

export type HermesApprovalItem = {
  id: string;
  actionId: string;
  actionType: string;
  status: string;
  requestedBy: string;
  summary: string | null;
  createdAt: string;
  notes: string | null;
};

export type HermesActionItem = {
  id: string;
  actionType: string;
  status: string;
  requestedBy: string;
  summary: string | null;
  policyDecision: string | null;
  createdAt: string;
  latestAuditEvent: string | null;
  latestAuditActor: string | null;
  latestAuditAt: string | null;
  latestAuditSummary: string | null;
  approvalDecidedBy: string | null;
  approvalNotes: string | null;
};

export type IntegrationHealthItem = {
  provider: string;
  status: string;
  lastError: string | null;
  connectedAt: string | null;
  configured: boolean;
  configuredFields: string[];
  missingFields: string[];
  checkedAt: string | null;
  lastSuccessfulCheckAt: string | null;
  tokenConfigured: boolean;
  baseUrlHost: string | null;
  lastSyncMethod: string | null;
  lastSyncStatus: string | null;
  lastSyncedAt: string | null;
  lastOrdersSyncAt: string | null;
  lastMembersSyncAt: string | null;
  lastSyncError: string | null;
};

export async function getCallsSummary(repSlug: string): Promise<CallsSummaryResult | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const orgUserIds = await collectOrgUserIds(rep.userId);
  const profiles = await prisma.repProfile.findMany({
    where: { userId: { in: orgUserIds } },
    select: { id: true },
  });
  const profileIds = profiles.map((profile) => profile.id);

  const calls = await prisma.aiCall.findMany({
    where: {
      session: { repProfileId: { in: profileIds } },
    },
    orderBy: { scheduledAt: "desc" },
    take: 10,
  });

  const [total, completed, inProgress, scheduled, drafts, failed, cancelled] = await Promise.all([
    prisma.aiCall.count({
      where: { session: { repProfileId: { in: profileIds } } },
    }),
    prisma.aiCall.count({
      where: { session: { repProfileId: { in: profileIds } }, status: "completed" },
    }),
    prisma.aiCall.count({
      where: { session: { repProfileId: { in: profileIds } }, status: "in_progress" },
    }),
    prisma.aiCall.count({
      where: {
        session: { repProfileId: { in: profileIds } },
        status: { in: ["scheduled", "ringing"] },
      },
    }),
    prisma.aiCall.count({
      where: {
        session: { repProfileId: { in: profileIds } },
        status: { in: ["draft", "pending_approval", "approved"] },
      },
    }),
    prisma.aiCall.count({
      where: { session: { repProfileId: { in: profileIds } }, status: "failed" },
    }),
    prisma.aiCall.count({
      where: { session: { repProfileId: { in: profileIds } }, status: "cancelled" },
    }),
  ]);

  return {
    total,
    completed,
    inProgress,
    scheduled,
    drafts,
    failed,
    cancelled,
    recent: calls.map((call) => ({
      id: call.id,
      phone: call.phone,
      status: call.status,
      outcome: call.outcome,
      disposition: call.disposition,
      durationSec: call.durationSec,
      transcriptSummary: call.transcriptSummary,
      rebuttalIds: call.rebuttalIds,
      scheduledAt: call.scheduledAt.toISOString(),
      startedAt: call.startedAt?.toISOString() ?? null,
      completedAt: call.completedAt?.toISOString() ?? null,
      sessionId: call.sessionId,
      leadProfileId: call.leadProfileId,
      nextStep: call.nextStep,
    })),
  };
}

export async function getRebuttalPanelItems(): Promise<RebuttalPanelItem[]> {
  const rebuttals = await listRebuttals();
  return rebuttals.map((item) => ({
    id: item.id,
    title: item.title,
    tags: item.tags,
    script: item.script,
    usageCount: item.usageCount,
  }));
}

export async function getHermesApprovals(ownerUserId?: string): Promise<HermesApprovalItem[]> {
  const approvals = await prisma.hermesApproval.findMany({
    where: {
      status: "pending",
      ...(ownerUserId
        ? {
            action: {
              payload: {
                path: ["ownerUserId"],
                equals: ownerUserId,
              },
            },
          }
        : {}),
    },
    include: {
      action: {
        select: {
          actionType: true,
          requestedBy: true,
          payload: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return approvals.map((approval) => ({
    id: approval.id,
    actionId: approval.actionId,
    actionType: approval.action.actionType,
    status: approval.status,
    requestedBy: approval.action.requestedBy,
    summary:
      approval.action.payload &&
      typeof approval.action.payload === "object" &&
      !Array.isArray(approval.action.payload) &&
      typeof (approval.action.payload as Record<string, unknown>).summary === "string"
        ? ((approval.action.payload as Record<string, unknown>).summary as string)
        : null,
    createdAt: approval.createdAt.toISOString(),
    notes: approval.notes,
  }));
}

export async function getRecentHermesActions(ownerUserId?: string): Promise<HermesActionItem[]> {
  const actions = await prisma.hermesAction.findMany({
    where: ownerUserId
      ? {
          payload: {
            path: ["ownerUserId"],
            equals: ownerUserId,
          },
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 10,
    include: {
      approval: {
        select: {
          decidedBy: true,
          notes: true,
        },
      },
      auditLogs: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          eventType: true,
          actor: true,
          detail: true,
          createdAt: true,
        },
      },
    },
  });

  return actions.map((action) => {
    const payload =
      action.payload && typeof action.payload === "object" && !Array.isArray(action.payload)
        ? (action.payload as Record<string, unknown>)
        : {};

    const policy =
      payload.policy && typeof payload.policy === "object" && !Array.isArray(payload.policy)
        ? (payload.policy as Record<string, unknown>)
        : null;

    const latestAudit = action.auditLogs[0] ?? null;
    const latestDetail =
      latestAudit?.detail &&
      typeof latestAudit.detail === "object" &&
      !Array.isArray(latestAudit.detail)
        ? (latestAudit.detail as Record<string, unknown>)
        : null;

    const summary =
      typeof payload.summary === "string"
        ? payload.summary
        : typeof latestDetail?.summary === "string"
          ? latestDetail.summary
          : null;

    return {
      id: action.id,
      actionType: action.actionType,
      status: action.status,
      requestedBy: action.requestedBy,
      summary,
      policyDecision: typeof policy?.decision === "string" ? policy.decision : null,
      createdAt: action.createdAt.toISOString(),
      latestAuditEvent: latestAudit?.eventType ?? null,
      latestAuditActor: latestAudit?.actor ?? null,
      latestAuditAt: latestAudit?.createdAt.toISOString() ?? null,
      latestAuditSummary:
        typeof latestDetail?.summary === "string"
          ? latestDetail.summary
          : typeof latestDetail?.blockedReason === "string"
            ? latestDetail.blockedReason
            : null,
      approvalDecidedBy: action.approval?.decidedBy ?? null,
      approvalNotes: action.approval?.notes ?? null,
    };
  });
}

export async function getIntegrationHealth(): Promise<IntegrationHealthItem[]> {
  const health = await syncNasIntegrationConnectionHealth(getNasConnector());
  const credentialMetadata = buildNasCredentialMetadata();

  const connection = await prisma.integrationConnection.findUnique({
    where: { provider: "nas" },
    include: { nasSyncState: true },
  });

  const syncState = connection?.nasSyncState;
  const stateJson =
    syncState?.state &&
    typeof syncState.state === "object" &&
    !Array.isArray(syncState.state)
      ? (syncState.state as Record<string, unknown>)
      : {};

  const lastSyncError =
    typeof stateJson.lastError === "string"
      ? stateJson.lastError
      : null;

  return [
    {
      provider: health.provider,
      status: health.status,
      lastError: health.lastError,
      connectedAt: health.connectedAt,
      configured: health.configured,
      configuredFields: health.configuredFields,
      missingFields: health.missingFields,
      checkedAt: health.checkedAt,
      lastSuccessfulCheckAt: health.lastSuccessfulCheckAt,
      tokenConfigured: credentialMetadata.tokenConfigured,
      baseUrlHost: credentialMetadata.baseUrlHost,
      lastSyncMethod: typeof stateJson.lastMethod === "string" ? stateJson.lastMethod : null,
      lastSyncStatus: syncState?.lastSyncStatus ?? null,
      lastSyncedAt: syncState?.lastSyncedAt?.toISOString() ?? null,
      lastOrdersSyncAt: syncState?.lastOrdersSyncAt?.toISOString() ?? null,
      lastMembersSyncAt: syncState?.lastMembersSyncAt?.toISOString() ?? null,
      lastSyncError,
    },
  ];
}

export async function getNasIntegrationHealthSnapshot() {
  const health = await getNasConnector().getHealth();
  return toPublicNasHealth(health);
}

export function getDashboardQrInfo(repSlug: string) {
  const base = env.appBaseUrl.replace(/\/$/, "");
  const funnelUrl = `${base}/r/${repSlug}`;
  const qrUrl = `/api/qr/${repSlug}`;

  return { funnelUrl, qrUrl };
}
