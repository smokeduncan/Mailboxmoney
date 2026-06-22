import type { AiCallStatus, FollowUpJob, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { assertOutreachConsent } from "@/lib/crm/consent";
import { evaluateHermesActionForRep } from "@/lib/hermes/policy-service";
import { submitHermesAction } from "@/lib/hermes/registry";
import { resolveHermesOwnerUserId } from "@/lib/hermes/owner";
import { writeHermesAuditLog } from "@/lib/hermes/audit";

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
  failureReason: string | null;
  providerRef: string | null;
  scheduledAt: string;
  approvedAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  createdBy: string | null;
  createdAt: string;
};

export type VoiceGateResult =
  | { ok: true; outcome: "draft"; call: AiCallRecord }
  | { ok: true; outcome: "queued"; call: AiCallRecord }
  | { ok: false; error: string };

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
  failureReason: string | null;
  providerRef: string | null;
  scheduledAt: Date;
  approvedAt: Date | null;
  startedAt: Date | null;
  endedAt: Date | null;
  createdBy: string | null;
  createdAt: Date;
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
    failureReason: row.failureReason,
    providerRef: row.providerRef,
    scheduledAt: row.scheduledAt.toISOString(),
    approvedAt: row.approvedAt?.toISOString() ?? null,
    startedAt: row.startedAt?.toISOString() ?? null,
    endedAt: row.endedAt?.toISOString() ?? null,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: string }).code === "P2002"
  );
}

async function createAiCallRecord(
  followUpJobId: string | null | undefined,
  data: Prisma.AiCallUncheckedCreateInput,
) {
  try {
    return await prisma.aiCall.create({ data });
  } catch (error) {
    if (!isUniqueConstraintError(error) || !followUpJobId) {
      throw error;
    }

    return prisma.aiCall.findUniqueOrThrow({
      where: { followUpJobId },
    });
  }
}

export function buildVoiceCallScript(input: {
  leadName: string | null;
  repName: string;
  stepIndex?: number | null;
}) {
  const name = input.leadName ?? "there";
  const stepLabel = input.stepIndex ? ` (nurture step ${input.stepIndex})` : "";

  return [
    `Hi ${name}, this is ${input.repName} calling from Rankhackers${stepLabel}.`,
    "I'm checking in on your questions and can share approved product or business information when you're ready.",
    "If now is not a good time, we can follow up another way.",
  ].join(" ");
}

type VoiceAuditEventType =
  | "ai.call.drafted"
  | "ai.call.queued"
  | "ai.call.approved"
  | "ai.call.rejected"
  | "ai.call.failed";

async function logVoiceAudit(input: {
  repSlug: string;
  eventType: VoiceAuditEventType;
  actor: string;
  sessionId: string;
  callId?: string | null;
  summary: string;
  actionId?: string | null;
}) {
  const ownerUserId = await resolveHermesOwnerUserId(input.repSlug);
  if (!ownerUserId) return;

  await writeHermesAuditLog({
    ownerUserId,
    actor: input.actor,
    actionId: input.actionId ?? null,
    eventType: input.eventType,
    detail: {
      sessionId: input.sessionId,
      callId: input.callId ?? null,
      summary: input.summary,
    },
  });
}

async function markFollowUpJobSent(jobId: string, now: Date) {
  await prisma.followUpJob.updateMany({
    where: { id: jobId, status: "pending" },
    data: {
      status: "sent",
      processedAt: now,
      failureReason: null,
    },
  });
}

async function markFollowUpJobFailed(jobId: string, now: Date, reason: string) {
  await prisma.followUpJob.updateMany({
    where: { id: jobId, status: "pending" },
    data: {
      status: "failed",
      processedAt: now,
      failureReason: reason,
    },
  });
}

async function createVoiceReviewTask(input: {
  leadProfileId: string;
  title: string;
  description: string;
  createdBy: string;
}) {
  const existing = await prisma.leadTask.findFirst({
    where: {
      leadProfileId: input.leadProfileId,
      status: "pending",
      title: input.title,
    },
  });

  if (existing) return existing;

  return prisma.leadTask.create({
    data: {
      leadProfileId: input.leadProfileId,
      title: input.title,
      description: input.description,
      channel: "voice",
      requiresConsent: true,
      blockedByConsent: false,
      createdBy: input.createdBy,
    },
  });
}

async function loadFollowUpJobContext(job: FollowUpJob) {
  return prisma.funnelSession.findUnique({
    where: { id: job.sessionId },
    include: {
      repProfile: { select: { id: true, slug: true, displayName: true } },
      leadProfile: {
        select: {
          id: true,
          displayName: true,
          email: true,
          phone: true,
          doNotContact: true,
          pipelineStage: true,
        },
      },
    },
  });
}

export async function getAiCallForFollowUpJob(followUpJobId: string) {
  const row = await prisma.aiCall.findUnique({
    where: { followUpJobId },
  });

  return row ? mapAiCall(row) : null;
}

export async function executeApprovedVoiceCall(hermesActionId: string, actor: string) {
  const call = await prisma.aiCall.findFirst({
    where: { hermesActionId },
    include: {
      session: {
        select: {
          repProfile: { select: { slug: true } },
        },
      },
    },
  });

  if (!call) return null;
  if (call.status === "approved") return mapAiCall(call);

  const consent = await assertOutreachConsent(call.sessionId, "voice");
  if (!consent.ok) {
    const failed = await prisma.aiCall.update({
      where: { id: call.id },
      data: {
        status: "failed",
        failureReason: consent.reason,
      },
    });

    if (call.followUpJobId) {
      await markFollowUpJobFailed(call.followUpJobId, new Date(), consent.reason);
    }

    await logVoiceAudit({
      repSlug: call.session.repProfile.slug,
      eventType: "ai.call.failed",
      actor,
      sessionId: call.sessionId,
      callId: call.id,
      summary: consent.reason,
      actionId: hermesActionId,
    });

    return mapAiCall(failed);
  }

  const now = new Date();
  const approved = await prisma.aiCall.update({
    where: { id: call.id },
    data: {
      status: "approved",
      approvedAt: now,
      failureReason: null,
    },
  });

  if (call.leadProfileId) {
    await createVoiceReviewTask({
      leadProfileId: call.leadProfileId,
      title: "Review approved AI voice call draft",
      description: "Owner approved this AI call draft. Review before any future dial phase enables live calling.",
      createdBy: actor,
    });
  }

  if (call.followUpJobId) {
    await markFollowUpJobSent(call.followUpJobId, now);
  }

  await logVoiceAudit({
    repSlug: call.session.repProfile.slug,
    eventType: "ai.call.approved",
    actor,
    sessionId: call.sessionId,
    callId: call.id,
    summary: "AI voice call draft approved by owner (not dialed in v1)",
    actionId: hermesActionId,
  });

  return mapAiCall(approved);
}

export async function rejectVoiceCall(hermesActionId: string, actor: string, reason: string) {
  const call = await prisma.aiCall.findFirst({
    where: { hermesActionId },
    include: {
      session: {
        select: {
          repProfile: { select: { slug: true } },
        },
      },
    },
  });

  if (!call) return null;

  const now = new Date();
  const cancelled = await prisma.aiCall.update({
    where: { id: call.id },
    data: {
      status: "cancelled",
      failureReason: reason,
    },
  });

  if (call.followUpJobId) {
    await markFollowUpJobFailed(call.followUpJobId, now, reason);
  }

  await logVoiceAudit({
    repSlug: call.session.repProfile.slug,
    eventType: "ai.call.rejected",
    actor,
    sessionId: call.sessionId,
    callId: call.id,
    summary: reason,
    actionId: hermesActionId,
  });

  return mapAiCall(cancelled);
}

export async function queueVoiceFollowUpGate(input: {
  job: FollowUpJob;
  now: Date;
}): Promise<VoiceGateResult> {
  const actor = input.job.scheduledBy ?? "follow-up-processor";
  const existing = await prisma.aiCall.findUnique({
    where: { followUpJobId: input.job.id },
  });

  if (existing) {
    if (existing.status === "approved" || existing.status === "draft") {
      return { ok: true, outcome: "draft", call: mapAiCall(existing) };
    }
    if (existing.status === "pending_approval") {
      return { ok: true, outcome: "queued", call: mapAiCall(existing) };
    }
    if (existing.status === "cancelled" || existing.status === "failed") {
      return { ok: false, error: existing.failureReason ?? "AI voice call draft failed" };
    }
  }

  const context = await loadFollowUpJobContext(input.job);
  if (!context) return { ok: false, error: "Funnel session not found" };

  const lead = context.leadProfile;
  if (lead?.doNotContact || lead?.pipelineStage === "do_not_contact") {
    await logVoiceAudit({
      repSlug: context.repProfile.slug,
      eventType: "ai.call.failed",
      actor,
      sessionId: input.job.sessionId,
      summary: "Lead is marked do-not-contact",
    });
    return { ok: false, error: "Lead is marked do-not-contact" };
  }

  const consent = await assertOutreachConsent(input.job.sessionId, "voice");
  if (!consent.ok) {
    await logVoiceAudit({
      repSlug: context.repProfile.slug,
      eventType: "ai.call.failed",
      actor,
      sessionId: input.job.sessionId,
      summary: consent.reason,
    });
    return { ok: false, error: consent.reason };
  }

  const policy = await evaluateHermesActionForRep(context.repProfile.slug, "call.ai_outbound", {
    mode: "execute",
    sessionId: input.job.sessionId,
    leadHasConsent: true,
  });

  if (!policy) return { ok: false, error: "Hermes owner not found for voice policy check" };
  if (policy.evaluation.decision === "blocked") {
    const reason = policy.evaluation.blockedReason ?? "Blocked by Hermes policy";
    await logVoiceAudit({
      repSlug: context.repProfile.slug,
      eventType: "ai.call.failed",
      actor,
      sessionId: input.job.sessionId,
      summary: reason,
    });
    return { ok: false, error: reason };
  }

  const phone = lead?.phone?.trim() ?? context.phone?.trim();
  if (!phone) return { ok: false, error: "Lead phone is required for AI voice follow-up" };

  const script = buildVoiceCallScript({
    leadName: lead?.displayName ?? null,
    repName: context.repProfile.displayName,
    stepIndex: input.job.stepIndex,
  });

  const call = await createAiCallRecord(input.job.id, {
    sessionId: input.job.sessionId,
    leadProfileId: lead?.id ?? null,
    repProfileId: context.repProfile.id,
    followUpJobId: input.job.id,
    phone,
    script,
    status: "pending_approval",
    scheduledAt: input.job.scheduledAt,
    createdBy: actor,
  });

  if (call.status === "approved" || call.status === "draft") {
    return { ok: true, outcome: "draft", call: mapAiCall(call) };
  }

  if (call.status === "pending_approval" && call.hermesActionId) {
    return { ok: true, outcome: "queued", call: mapAiCall(call) };
  }

  const hermes = await submitHermesAction(context.repProfile.slug, actor, {
    actionKey: "call.ai_outbound",
    context: { mode: "execute", sessionId: input.job.sessionId, leadHasConsent: true },
    summary: `AI voice call draft for ${lead?.displayName ?? "lead"}`,
    targetId: lead?.id,
    payload: {
      script,
      aiCallId: call.id,
      followUpJobId: input.job.id,
      phone,
    },
  });

  if (!hermes.ok) {
    await prisma.aiCall.update({
      where: { id: call.id },
      data: {
        status: "failed",
        failureReason: hermes.error,
      },
    });

    await markFollowUpJobFailed(input.job.id, input.now, hermes.error);

    await logVoiceAudit({
      repSlug: context.repProfile.slug,
      eventType: "ai.call.failed",
      actor,
      sessionId: input.job.sessionId,
      callId: call.id,
      summary: hermes.error,
    });

    return { ok: false, error: hermes.error };
  }

  const queued = await prisma.aiCall.update({
    where: { id: call.id },
    data: {
      hermesActionId: hermes.action.id,
      status: "pending_approval",
    },
  });

  if (lead?.id) {
    await createVoiceReviewTask({
      leadProfileId: lead.id,
      title: "Review AI voice call draft",
      description: "Owner approval is required before this AI call draft can advance.",
      createdBy: actor,
    });
  }

  await logVoiceAudit({
    repSlug: context.repProfile.slug,
    eventType:
      hermes.evaluation.decision === "approval_required" ? "ai.call.queued" : "ai.call.drafted",
    actor,
    sessionId: input.job.sessionId,
    callId: call.id,
    summary: "AI voice call draft queued for owner approval",
    actionId: hermes.action.id,
  });

  return { ok: true, outcome: "queued", call: mapAiCall(queued) };
}

export async function listAiCallsForSession(sessionId: string) {
  const rows = await prisma.aiCall.findMany({
    where: { sessionId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return rows.map(mapAiCall);
}
