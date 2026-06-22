import type { AiCallStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { collectOrgUserIds } from "@/lib/dashboard/tree";
import { getRepBySlug } from "@/lib/rep";
import { incrementRebuttalUsage, listRebuttals } from "@/lib/rebuttal";
import { resolveHermesOwnerUserId } from "@/lib/hermes/owner";
import { writeHermesAuditLog } from "@/lib/hermes/audit";

export const CALL_OUTCOME_DISPOSITIONS = [
  "converted_purchase",
  "converted_signup",
  "callback_requested",
  "not_interested",
  "no_answer",
  "voicemail",
  "other",
] as const;

export type CallOutcomeDisposition = (typeof CALL_OUTCOME_DISPOSITIONS)[number];

export type AiCallRecord = {
  id: string;
  sessionId: string;
  leadProfileId: string | null;
  repProfileId: string;
  followUpJobId: string | null;
  hermesActionId: string | null;
  phone: string;
  script: string;
  status: AiCallStatus;
  outcome: string | null;
  disposition: string | null;
  durationSec: number | null;
  transcriptSummary: string | null;
  transcriptText: string | null;
  rebuttalIds: string[];
  failureReason: string | null;
  outcomeNotes: string | null;
  nextStep: string | null;
  providerRef: string | null;
  scheduledAt: string;
  approvedAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  completedAt: string | null;
  recordedBy: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CallOutcomeResult =
  | { ok: true; call: AiCallRecord }
  | { ok: false; error: string; status?: number };

export type CompleteAiCallOutcomeInput = {
  outcome?: string;
  disposition?: string;
  durationSec?: number;
  transcriptSummary?: string;
  transcriptText?: string;
  rebuttalIds?: string[];
  outcomeNotes?: string;
  nextStep?: string;
};

type CallOutcomeAuditEvent =
  | "ai.call.started"
  | "ai.call.completed"
  | "ai.call.failed"
  | "ai.call.cancelled"
  | "ai.call.outcome_recorded";

function mapAiCall(row: {
  id: string;
  sessionId: string;
  leadProfileId: string | null;
  repProfileId: string;
  followUpJobId: string | null;
  hermesActionId: string | null;
  phone: string;
  script: string;
  status: AiCallStatus;
  outcome: string | null;
  disposition: string | null;
  durationSec: number | null;
  transcriptSummary: string | null;
  transcriptText: string | null;
  rebuttalIds: string[];
  failureReason: string | null;
  outcomeNotes: string | null;
  nextStep: string | null;
  providerRef: string | null;
  scheduledAt: Date;
  approvedAt: Date | null;
  startedAt: Date | null;
  endedAt: Date | null;
  completedAt: Date | null;
  recordedBy: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}): AiCallRecord {
  return {
    id: row.id,
    sessionId: row.sessionId,
    leadProfileId: row.leadProfileId,
    repProfileId: row.repProfileId,
    followUpJobId: row.followUpJobId,
    hermesActionId: row.hermesActionId,
    phone: row.phone,
    script: row.script,
    status: row.status,
    outcome: row.outcome,
    disposition: row.disposition,
    durationSec: row.durationSec,
    transcriptSummary: row.transcriptSummary,
    transcriptText: row.transcriptText,
    rebuttalIds: row.rebuttalIds,
    failureReason: row.failureReason,
    outcomeNotes: row.outcomeNotes,
    nextStep: row.nextStep,
    providerRef: row.providerRef,
    scheduledAt: row.scheduledAt.toISOString(),
    approvedAt: row.approvedAt?.toISOString() ?? null,
    startedAt: row.startedAt?.toISOString() ?? null,
    endedAt: row.endedAt?.toISOString() ?? null,
    completedAt: row.completedAt?.toISOString() ?? null,
    recordedBy: row.recordedBy,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function isCallOutcomeDisposition(value: string): value is CallOutcomeDisposition {
  return (CALL_OUTCOME_DISPOSITIONS as readonly string[]).includes(value);
}

async function getOrgProfileIds(repSlug: string) {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const orgUserIds = await collectOrgUserIds(rep.userId);
  const profiles = await prisma.repProfile.findMany({
    where: { userId: { in: orgUserIds } },
    select: { id: true },
  });

  return {
    rep,
    profileIds: profiles.map((profile) => profile.id),
  };
}

async function logCallOutcomeAudit(input: {
  repSlug: string;
  eventType: CallOutcomeAuditEvent;
  actor: string;
  call: AiCallRecord;
  summary: string;
  extra?: Record<string, unknown>;
}) {
  const ownerUserId = await resolveHermesOwnerUserId(input.repSlug);
  if (!ownerUserId) return;

  await writeHermesAuditLog({
    ownerUserId,
    actor: input.actor,
    actionId: input.call.hermesActionId,
    eventType: input.eventType,
    detail: {
      callId: input.call.id,
      sessionId: input.call.sessionId,
      outcome: input.call.outcome,
      disposition: input.call.disposition,
      durationSec: input.call.durationSec,
      summary: input.summary,
      ...input.extra,
    },
  });
}

export async function getScopedAiCall(callId: string, repSlug: string) {
  const org = await getOrgProfileIds(repSlug);
  if (!org) return null;

  const row = await prisma.aiCall.findFirst({
    where: {
      id: callId,
      repProfileId: { in: org.profileIds },
    },
  });

  return row ? mapAiCall(row) : null;
}

export async function listAiCallsForOrg(
  repSlug: string,
  options?: { status?: string; limit?: number },
): Promise<AiCallRecord[]> {
  const org = await getOrgProfileIds(repSlug);
  if (!org) return [];

  const where: Prisma.AiCallWhereInput = {
    repProfileId: { in: org.profileIds },
  };

  if (options?.status) {
    where.status = options.status as AiCallStatus;
  }

  const limit = options?.limit ?? 50;

  const rows = await prisma.aiCall.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }, { scheduledAt: "desc" }],
    take: Math.min(Math.max(limit, 1), 100),
  });

  return rows.map(mapAiCall);
}

async function createFollowUpTask(input: {
  leadProfileId: string;
  nextStep: string;
  actor: string;
}) {
  const title = "Follow up after AI call outcome";
  const existing = await prisma.leadTask.findFirst({
    where: {
      leadProfileId: input.leadProfileId,
      status: "pending",
      title,
    },
  });

  if (existing) {
    return prisma.leadTask.update({
      where: { id: existing.id },
      data: { description: input.nextStep },
    });
  }

  return prisma.leadTask.create({
    data: {
      leadProfileId: input.leadProfileId,
      title,
      description: input.nextStep,
      channel: "voice",
      requiresConsent: false,
      blockedByConsent: false,
      createdBy: input.actor,
    },
  });
}

async function incrementRebuttalUsages(rebuttalIds: string[]) {
  const uniqueIds = [...new Set(rebuttalIds.filter(Boolean))];
  for (const id of uniqueIds) {
    try {
      await incrementRebuttalUsage(id);
    } catch {
      // Ignore missing rebuttal IDs in v1.
    }
  }
}

export async function startAiCallReview(
  callId: string,
  repSlug: string,
  actor: string,
): Promise<CallOutcomeResult> {
  const existing = await getScopedAiCall(callId, repSlug);
  if (!existing) return { ok: false, error: "Call not found", status: 404 };
  if (existing.status !== "approved") {
    return { ok: false, error: "Only approved calls can be moved to in_progress", status: 409 };
  }

  const now = new Date();
  const updated = await prisma.aiCall.update({
    where: { id: callId },
    data: {
      status: "in_progress",
      startedAt: now,
      recordedBy: actor,
    },
  });

  const call = mapAiCall(updated);
  await logCallOutcomeAudit({
    repSlug,
    eventType: "ai.call.started",
    actor,
    call,
    summary: "AI call review started (no live dial in v1)",
  });

  return { ok: true, call };
}

export async function completeAiCallOutcome(
  callId: string,
  repSlug: string,
  actor: string,
  input: CompleteAiCallOutcomeInput,
): Promise<CallOutcomeResult> {
  const existing = await getScopedAiCall(callId, repSlug);
  if (!existing) return { ok: false, error: "Call not found", status: 404 };
  if (existing.status !== "approved" && existing.status !== "in_progress") {
    return {
      ok: false,
      error: "Only approved or in_progress calls can be completed",
      status: 409,
    };
  }

  if (input.disposition && !isCallOutcomeDisposition(input.disposition)) {
    return { ok: false, error: "Invalid call disposition", status: 400 };
  }

  if (input.durationSec !== undefined && (!Number.isInteger(input.durationSec) || input.durationSec < 0)) {
    return { ok: false, error: "durationSec must be a non-negative integer", status: 400 };
  }

  const now = new Date();
  const rebuttalIds = input.rebuttalIds ?? existing.rebuttalIds;

  const updated = await prisma.aiCall.update({
    where: { id: callId },
    data: {
      status: "completed",
      outcome: input.outcome?.trim() || input.disposition || existing.outcome,
      disposition: input.disposition ?? existing.disposition,
      durationSec: input.durationSec ?? existing.durationSec,
      transcriptSummary: input.transcriptSummary?.trim() ?? existing.transcriptSummary,
      transcriptText: input.transcriptText?.trim() ?? existing.transcriptText,
      rebuttalIds,
      outcomeNotes: input.outcomeNotes?.trim() ?? existing.outcomeNotes,
      nextStep: input.nextStep?.trim() ?? existing.nextStep,
      endedAt: now,
      completedAt: now,
      recordedBy: actor,
      failureReason: null,
    },
  });

  if (rebuttalIds.length > 0) {
    await incrementRebuttalUsages(rebuttalIds);
  }

  if (input.nextStep?.trim() && existing.leadProfileId) {
    await createFollowUpTask({
      leadProfileId: existing.leadProfileId,
      nextStep: input.nextStep.trim(),
      actor,
    });
  }

  const call = mapAiCall(updated);
  const summary =
    input.transcriptSummary?.trim() ||
    `Call completed with disposition ${call.disposition ?? call.outcome ?? "recorded"}`;

  await logCallOutcomeAudit({
    repSlug,
    eventType: "ai.call.completed",
    actor,
    call,
    summary,
  });

  await logCallOutcomeAudit({
    repSlug,
    eventType: "ai.call.outcome_recorded",
    actor,
    call,
    summary,
    extra: {
      rebuttalIds: call.rebuttalIds,
      nextStep: call.nextStep,
    },
  });

  return { ok: true, call };
}

export async function failAiCallOutcome(
  callId: string,
  repSlug: string,
  actor: string,
  reason: string,
): Promise<CallOutcomeResult> {
  const trimmed = reason.trim();
  if (!trimmed) return { ok: false, error: "Failure reason is required", status: 400 };

  const existing = await getScopedAiCall(callId, repSlug);
  if (!existing) return { ok: false, error: "Call not found", status: 404 };
  if (existing.status === "completed" || existing.status === "cancelled") {
    return { ok: false, error: "Completed or cancelled calls cannot be marked failed", status: 409 };
  }

  const now = new Date();
  const updated = await prisma.aiCall.update({
    where: { id: callId },
    data: {
      status: "failed",
      failureReason: trimmed,
      endedAt: now,
      recordedBy: actor,
    },
  });

  const call = mapAiCall(updated);
  await logCallOutcomeAudit({
    repSlug,
    eventType: "ai.call.failed",
    actor,
    call,
    summary: trimmed,
  });

  return { ok: true, call };
}

export async function cancelAiCallOutcome(
  callId: string,
  repSlug: string,
  actor: string,
  reason: string,
): Promise<CallOutcomeResult> {
  const trimmed = reason.trim();
  if (!trimmed) return { ok: false, error: "Cancellation reason is required", status: 400 };

  const existing = await getScopedAiCall(callId, repSlug);
  if (!existing) return { ok: false, error: "Call not found", status: 404 };
  if (existing.status === "completed") {
    return { ok: false, error: "Completed calls cannot be cancelled", status: 409 };
  }

  const now = new Date();
  const updated = await prisma.aiCall.update({
    where: { id: callId },
    data: {
      status: "cancelled",
      failureReason: trimmed,
      endedAt: now,
      recordedBy: actor,
    },
  });

  const call = mapAiCall(updated);
  await logCallOutcomeAudit({
    repSlug,
    eventType: "ai.call.cancelled",
    actor,
    call,
    summary: trimmed,
  });

  return { ok: true, call };
}

export async function resolveRebuttalTitles(rebuttalIds: string[]) {
  if (rebuttalIds.length === 0) return [];

  const all = await listRebuttals();
  const byId = new Map(all.map((item) => [item.id, item.title]));

  return rebuttalIds.map((id) => ({
    id,
    title: byId.get(id) ?? id,
  }));
}
