import type { HermesActionStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  logHermesApprovalApproved,
  logHermesApprovalBlockedByPolicy,
  logHermesApprovalRejected,
} from "@/lib/hermes/audit";
import { executeApprovedSmsOutbound, rejectSmsOutbound } from "@/lib/crm/outbound-gates";
import { executeApprovedVoiceCall, rejectVoiceCall } from "@/lib/crm/voice-gates";
import { canManageHermesAuthorization } from "@/lib/hermes/owner";
import { evaluateHermesActionForRep } from "@/lib/hermes/policy-service";
import { isHermesActionKey } from "@/lib/hermes/actions";
import type { HermesActionKey } from "@/lib/hermes/types";

export type HermesApprovalRecord = {
  id: string;
  actionId: string;
  actionType: HermesActionKey;
  status: string;
  requestedBy: string;
  summary: string | null;
  createdAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  notes: string | null;
};

export type HermesApprovalDecisionResult =
  | { ok: true; approval: HermesApprovalRecord; actionStatus: HermesActionStatus }
  | { ok: false; status: number; error: string };

const MAX_REJECTION_REASON_LENGTH = 500;

function readPayloadString(payload: unknown, key: string): string | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const value = (payload as Record<string, unknown>)[key];
  return typeof value === "string" ? value : null;
}

function mapApprovalRow(row: {
  id: string;
  actionId: string;
  status: string;
  createdAt: Date;
  decidedAt: Date | null;
  decidedBy: string | null;
  notes: string | null;
  action: {
    actionType: string;
    requestedBy: string;
    payload: unknown;
  };
}): HermesApprovalRecord {
  return {
    id: row.id,
    actionId: row.actionId,
    actionType: row.action.actionType as HermesActionKey,
    status: row.status,
    requestedBy: row.action.requestedBy,
    summary: readPayloadString(row.action.payload, "summary"),
    createdAt: row.createdAt.toISOString(),
    decidedAt: row.decidedAt?.toISOString() ?? null,
    decidedBy: row.decidedBy,
    notes: row.notes,
  };
}

async function loadPendingApprovalForOwner(approvalId: string, ownerUserId: string) {
  return prisma.hermesApproval.findFirst({
    where: {
      id: approvalId,
      status: "pending",
      action: {
        payload: {
          path: ["ownerUserId"],
          equals: ownerUserId,
        },
      },
    },
    include: {
      action: true,
    },
  });
}

function mergeExecutionPayload(
  payload: unknown,
  execution: Record<string, Prisma.InputJsonValue | null>,
): Prisma.InputJsonValue {
  const base =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as Record<string, Prisma.InputJsonValue | null>)
      : {};

  return {
    ...base,
    execution,
  };
}

export async function listPendingHermesApprovals(ownerUserId: string): Promise<HermesApprovalRecord[]> {
  const approvals = await prisma.hermesApproval.findMany({
    where: {
      status: "pending",
      action: {
        payload: {
          path: ["ownerUserId"],
          equals: ownerUserId,
        },
      },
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
    take: 50,
  });

  return approvals.map(mapApprovalRow);
}

export async function approveHermesAction(
  repSlug: string,
  decidedBy: string,
  approvalId: string,
): Promise<HermesApprovalDecisionResult> {
  const canManage = await canManageHermesAuthorization(repSlug);
  if (!canManage) {
    return { ok: false, status: 403, error: "Only the org owner can approve Hermes actions" };
  }

  const owner = await prisma.user.findFirst({
    where: { profile: { slug: repSlug }, role: "OWNER" },
    select: { id: true },
  });

  if (!owner) {
    return { ok: false, status: 404, error: "Hermes owner not found" };
  }

  const pending = await loadPendingApprovalForOwner(approvalId, owner.id);
  if (!pending) {
    return { ok: false, status: 404, error: "Pending approval not found" };
  }

  const actionKey = pending.action.actionType;
  if (!isHermesActionKey(actionKey)) {
    return { ok: false, status: 400, error: "Approval action type is invalid" };
  }

  const payload = pending.action.payload;
  const repSlugFromPayload = readPayloadString(payload, "repSlug") ?? repSlug;
  const contextRaw =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as Record<string, unknown>).context
      : undefined;

  const policy = await evaluateHermesActionForRep(
    repSlugFromPayload,
    actionKey,
    contextRaw && typeof contextRaw === "object" && !Array.isArray(contextRaw)
      ? (contextRaw as Parameters<typeof evaluateHermesActionForRep>[2])
      : { mode: "execute" },
  );

  if (!policy) {
    return { ok: false, status: 404, error: "Hermes owner not found" };
  }

  if (policy.evaluation.decision === "blocked") {
    await prisma.$transaction(async (tx) => {
      await tx.hermesApproval.update({
        where: { id: approvalId },
        data: {
          status: "rejected",
          decidedBy,
          decidedAt: new Date(),
          notes: policy.evaluation.blockedReason ?? "Blocked by policy at approval time",
        },
      });

      await tx.hermesAction.update({
        where: { id: pending.actionId },
        data: {
          status: "failed",
          payload: mergeExecutionPayload(pending.action.payload, {
            approvedAt: null,
            executedAt: null,
            failureReason: policy.evaluation.blockedReason,
          }),
        },
      });
    });

    await logHermesApprovalBlockedByPolicy({
      ownerUserId: owner.id,
      actor: decidedBy,
      repSlug: repSlugFromPayload,
      actionId: pending.actionId,
      actionKey,
      evaluation: policy.evaluation,
      summary: readPayloadString(payload, "summary"),
    });

    if (actionKey === "sms.send") {
      await rejectSmsOutbound(
        pending.actionId,
        decidedBy,
        policy.evaluation.blockedReason ?? "Blocked by policy at approval time",
      );
    }

    if (actionKey === "call.ai_outbound") {
      await rejectVoiceCall(
        pending.actionId,
        decidedBy,
        policy.evaluation.blockedReason ?? "Blocked by policy at approval time",
      );
    }

    return {
      ok: false,
      status: 409,
      error: policy.evaluation.blockedReason ?? "Action blocked by policy at approval time",
    };
  }

  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const approval = await tx.hermesApproval.update({
      where: { id: approvalId },
      data: {
        status: "approved",
        decidedBy,
        decidedAt: now,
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
    });

    await tx.hermesAction.update({
      where: { id: pending.actionId },
      data: {
        status: "executed",
        payload: mergeExecutionPayload(pending.action.payload, {
          approvedAt: now.toISOString(),
          executedAt: now.toISOString(),
          approvedBy: decidedBy,
          executionNote: "Approved and executed once via Hermes approval queue (v1 registry).",
        }),
      },
    });

    return approval;
  });

  await logHermesApprovalApproved({
    ownerUserId: owner.id,
    actor: decidedBy,
    repSlug: repSlugFromPayload,
    actionId: pending.actionId,
    actionKey,
    actionStatus: "executed",
    summary: readPayloadString(payload, "summary"),
  });

  if (actionKey === "sms.send") {
    await executeApprovedSmsOutbound(pending.actionId, decidedBy);
  }

  if (actionKey === "call.ai_outbound") {
    await executeApprovedVoiceCall(pending.actionId, decidedBy);
  }

  return {
    ok: true,
    approval: mapApprovalRow(updated),
    actionStatus: "executed",
  };
}

export async function rejectHermesAction(
  repSlug: string,
  decidedBy: string,
  approvalId: string,
  reason?: string,
): Promise<HermesApprovalDecisionResult> {
  const canManage = await canManageHermesAuthorization(repSlug);
  if (!canManage) {
    return { ok: false, status: 403, error: "Only the org owner can reject Hermes actions" };
  }

  const owner = await prisma.user.findFirst({
    where: { profile: { slug: repSlug }, role: "OWNER" },
    select: { id: true },
  });

  if (!owner) {
    return { ok: false, status: 404, error: "Hermes owner not found" };
  }

  const pending = await loadPendingApprovalForOwner(approvalId, owner.id);
  if (!pending) {
    return { ok: false, status: 404, error: "Pending approval not found" };
  }

  const trimmedReason = reason?.trim() ?? "";
  if (!trimmedReason) {
    return { ok: false, status: 400, error: "Rejection reason is required" };
  }

  if (trimmedReason.length > MAX_REJECTION_REASON_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `Rejection reason must be at most ${MAX_REJECTION_REASON_LENGTH} characters`,
    };
  }

  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const approval = await tx.hermesApproval.update({
      where: { id: approvalId },
      data: {
        status: "rejected",
        decidedBy,
        decidedAt: now,
        notes: trimmedReason,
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
    });

    await tx.hermesAction.update({
      where: { id: pending.actionId },
      data: {
        status: "failed",
        payload: mergeExecutionPayload(pending.action.payload, {
          approvedAt: null,
          executedAt: null,
          rejectedAt: now.toISOString(),
          rejectedBy: decidedBy,
          rejectionReason: trimmedReason,
        }),
      },
    });

    return approval;
  });

  await logHermesApprovalRejected({
    ownerUserId: owner.id,
    actor: decidedBy,
    repSlug: readPayloadString(pending.action.payload, "repSlug") ?? repSlug,
    actionId: pending.actionId,
    actionKey: pending.action.actionType as HermesActionKey,
    actionStatus: "failed",
    rejectionReason: trimmedReason,
    summary: readPayloadString(pending.action.payload, "summary"),
  });

  if (pending.action.actionType === "sms.send") {
    await rejectSmsOutbound(pending.actionId, decidedBy, trimmedReason);
  }

  if (pending.action.actionType === "call.ai_outbound") {
    await rejectVoiceCall(pending.actionId, decidedBy, trimmedReason);
  }

  return {
    ok: true,
    approval: mapApprovalRow(updated),
    actionStatus: "failed",
  };
}
