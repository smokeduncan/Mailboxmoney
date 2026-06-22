import type { FollowUpChannel, FollowUpJob, OutboundMessageStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  assertOutreachConsent,
  buildOptOutPlaceholder,
  type ConsentChannel,
} from "@/lib/crm/consent";
import { evaluateHermesActionForRep } from "@/lib/hermes/policy-service";
import { submitHermesAction } from "@/lib/hermes/registry";
import { resolveHermesOwnerUserId } from "@/lib/hermes/owner";
import { writeHermesAuditLog } from "@/lib/hermes/audit";

export type OutboundMessageRecord = {
  id: string;
  sessionId: string;
  leadProfileId: string | null;
  followUpJobId: string | null;
  hermesActionId: string | null;
  channel: FollowUpChannel;
  status: OutboundMessageStatus;
  recipient: string;
  subject: string | null;
  body: string;
  optOutAppended: boolean;
  sentAt: string | null;
  failureReason: string | null;
  providerRef: string | null;
  createdBy: string;
  createdAt: string;
};

export type FollowUpGateResult =
  | { ok: true; outcome: "draft"; message: OutboundMessageRecord }
  | { ok: true; outcome: "queued"; message: OutboundMessageRecord }
  | { ok: false; error: string };

function mapOutboundMessage(row: {
  id: string;
  sessionId: string;
  leadProfileId: string | null;
  followUpJobId: string | null;
  hermesActionId: string | null;
  channel: FollowUpChannel;
  status: OutboundMessageStatus;
  recipient: string;
  subject: string | null;
  body: string;
  optOutAppended: boolean;
  sentAt: Date | null;
  failureReason: string | null;
  providerRef: string | null;
  createdBy: string;
  createdAt: Date;
}): OutboundMessageRecord {
  return {
    id: row.id,
    sessionId: row.sessionId,
    leadProfileId: row.leadProfileId,
    followUpJobId: row.followUpJobId,
    hermesActionId: row.hermesActionId,
    channel: row.channel,
    status: row.status,
    recipient: row.recipient,
    subject: row.subject,
    body: row.body,
    optOutAppended: row.optOutAppended,
    sentAt: row.sentAt?.toISOString() ?? null,
    failureReason: row.failureReason,
    providerRef: row.providerRef,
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

async function createOutboundMessageRecord(data: Prisma.OutboundMessageUncheckedCreateInput) {
  try {
    return await prisma.outboundMessage.create({ data });
  } catch (error) {
    if (!isUniqueConstraintError(error) || typeof data.followUpJobId !== "string") {
      throw error;
    }

    return prisma.outboundMessage.findUniqueOrThrow({
      where: { followUpJobId: data.followUpJobId },
    });
  }
}

export function appendOptOutLanguage(body: string, channel: ConsentChannel): string {
  const footer = buildOptOutPlaceholder(channel);
  if (body.toLowerCase().includes("stop") || body.includes(footer)) {
    return body;
  }

  return `${body.trim()}\n\n${footer}`;
}

export function buildFollowUpMessage(input: {
  channel: FollowUpChannel;
  leadName: string | null;
  repName: string;
  stepIndex?: number | null;
}) {
  const name = input.leadName ?? "there";
  const stepLabel = input.stepIndex ? ` (step ${input.stepIndex})` : "";

  if (input.channel === "sms") {
    return {
      subject: null,
      body: `Hi ${name}, this is ${input.repName} from Rankhackers. Checking in on your questions${stepLabel}. Reply here if you want help with next steps.`,
    };
  }

  return {
    subject: `Following up on your Rankhackers conversation${stepLabel}`,
    body: `Hi ${name},\n\nThis is ${input.repName} following up on your recent Rankhackers conversation${stepLabel}. I am happy to share approved product or business information whenever you are ready.\n\nBest,\n${input.repName}`,
  };
}

type OutboundAuditEventType =
  | "outbound.email.drafted"
  | "outbound.sms.drafted"
  | "outbound.sms.queued"
  | "outbound.sms.approved"
  | "outbound.sms.rejected"
  | "outbound.message.failed";

async function logOutboundAudit(input: {
  repSlug: string;
  eventType: OutboundAuditEventType;
  actor: string;
  sessionId: string;
  messageId?: string | null;
  channel: FollowUpChannel;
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
      messageId: input.messageId ?? null,
      channel: input.channel,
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

async function createOutboundReviewTask(input: {
  leadProfileId: string;
  channel: FollowUpChannel;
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
      channel: input.channel,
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

export async function getOutboundMessageForFollowUpJob(followUpJobId: string) {
  const row = await prisma.outboundMessage.findUnique({
    where: { followUpJobId },
  });

  return row ? mapOutboundMessage(row) : null;
}

/** Marks an approved SMS draft as owner-approved. Does not send live messages in v1. */
export async function executeApprovedSmsOutbound(hermesActionId: string, actor: string) {
  const message = await prisma.outboundMessage.findFirst({
    where: { hermesActionId },
    include: {
      followUpJob: true,
      session: {
        select: {
          repProfile: { select: { slug: true } },
        },
      },
    },
  });

  if (!message || message.channel !== "sms") return null;
  if (message.status === "approved" || message.status === "sent") {
    return mapOutboundMessage(message);
  }

  const consent = await assertOutreachConsent(message.sessionId, "sms");
  if (!consent.ok) {
    const failed = await prisma.outboundMessage.update({
      where: { id: message.id },
      data: {
        status: "failed",
        failureReason: consent.reason,
      },
    });

    if (message.followUpJobId) {
      await markFollowUpJobFailed(message.followUpJobId, new Date(), consent.reason);
    }

    await logOutboundAudit({
      repSlug: message.session.repProfile.slug,
      eventType: "outbound.message.failed",
      actor,
      sessionId: message.sessionId,
      messageId: message.id,
      channel: "sms",
      summary: consent.reason,
      actionId: hermesActionId,
    });

    return mapOutboundMessage(failed);
  }

  const approved = await prisma.outboundMessage.update({
    where: { id: message.id },
    data: {
      status: "approved",
      failureReason: null,
    },
  });

  if (message.leadProfileId) {
    await createOutboundReviewTask({
      leadProfileId: message.leadProfileId,
      channel: "sms",
      title: "Review approved SMS follow-up draft",
      description: "Owner approved this SMS draft. Review before any future send phase enables delivery.",
      createdBy: actor,
    });
  }

  if (message.followUpJobId) {
    await markFollowUpJobSent(message.followUpJobId, new Date());
  }

  await logOutboundAudit({
    repSlug: message.session.repProfile.slug,
    eventType: "outbound.sms.approved",
    actor,
    sessionId: message.sessionId,
    messageId: message.id,
    channel: "sms",
    summary: "SMS draft approved by owner (not sent in v1)",
    actionId: hermesActionId,
  });

  return mapOutboundMessage(approved);
}

export async function rejectSmsOutbound(hermesActionId: string, actor: string, reason: string) {
  const message = await prisma.outboundMessage.findFirst({
    where: { hermesActionId },
    include: {
      session: {
        select: {
          repProfile: { select: { slug: true } },
        },
      },
    },
  });

  if (!message) return null;

  const now = new Date();
  const rejected = await prisma.outboundMessage.update({
    where: { id: message.id },
    data: {
      status: "rejected",
      failureReason: reason,
    },
  });

  if (message.followUpJobId) {
    await markFollowUpJobFailed(message.followUpJobId, now, reason);
  }

  await logOutboundAudit({
    repSlug: message.session.repProfile.slug,
    eventType: "outbound.sms.rejected",
    actor,
    sessionId: message.sessionId,
    messageId: message.id,
    channel: message.channel,
    summary: reason,
    actionId: hermesActionId,
  });

  return mapOutboundMessage(rejected);
}

export async function executeEmailFollowUpGate(input: {
  job: FollowUpJob;
  now: Date;
}): Promise<FollowUpGateResult> {
  const actor = input.job.scheduledBy ?? "follow-up-processor";
  const existing = await prisma.outboundMessage.findUnique({
    where: { followUpJobId: input.job.id },
  });

  if (existing) {
    if (existing.status === "draft" || existing.status === "approved" || existing.status === "sent") {
      return { ok: true, outcome: "draft", message: mapOutboundMessage(existing) };
    }
    if (existing.status === "failed" || existing.status === "rejected") {
      return { ok: false, error: existing.failureReason ?? "Outbound email draft failed" };
    }
  }

  const context = await loadFollowUpJobContext(input.job);
  if (!context) return { ok: false, error: "Funnel session not found" };

  const lead = context.leadProfile;
  if (lead?.doNotContact || lead?.pipelineStage === "do_not_contact") {
    await logOutboundAudit({
      repSlug: context.repProfile.slug,
      eventType: "outbound.message.failed",
      actor,
      sessionId: input.job.sessionId,
      channel: "email",
      summary: "Lead is marked do-not-contact",
    });
    return { ok: false, error: "Lead is marked do-not-contact" };
  }

  const consent = await assertOutreachConsent(input.job.sessionId, "email");
  if (!consent.ok) {
    await logOutboundAudit({
      repSlug: context.repProfile.slug,
      eventType: "outbound.message.failed",
      actor,
      sessionId: input.job.sessionId,
      channel: "email",
      summary: consent.reason,
    });
    return { ok: false, error: consent.reason };
  }

  const policy = await evaluateHermesActionForRep(context.repProfile.slug, "email.draft", {
    mode: "draft",
    sessionId: input.job.sessionId,
    leadHasConsent: true,
  });

  if (!policy) return { ok: false, error: "Hermes owner not found for email policy check" };
  if (policy.evaluation.decision === "blocked") {
    const reason = policy.evaluation.blockedReason ?? "Blocked by Hermes policy";
    await logOutboundAudit({
      repSlug: context.repProfile.slug,
      eventType: "outbound.message.failed",
      actor,
      sessionId: input.job.sessionId,
      channel: "email",
      summary: reason,
    });
    return { ok: false, error: reason };
  }

  const recipient = lead?.email?.trim();
  if (!recipient) return { ok: false, error: "Lead email is required for email follow-up" };

  const draft = buildFollowUpMessage({
    channel: "email",
    leadName: lead?.displayName ?? null,
    repName: context.repProfile.displayName,
    stepIndex: input.job.stepIndex,
  });
  const body = appendOptOutLanguage(draft.body, "email");

  const message = await createOutboundMessageRecord({
    sessionId: input.job.sessionId,
    leadProfileId: lead?.id ?? null,
    repProfileId: context.repProfile.id,
    followUpJobId: input.job.id,
    channel: "email",
    status: "draft",
    recipient,
    subject: draft.subject,
    body,
    optOutAppended: true,
    createdBy: actor,
  });

  if (lead?.id) {
    await createOutboundReviewTask({
      leadProfileId: lead.id,
      channel: "email",
      title: "Review email follow-up draft",
      description: draft.subject ?? "Review the prepared email follow-up before any future send phase.",
      createdBy: actor,
    });
  }

  await markFollowUpJobSent(input.job.id, input.now);

  await logOutboundAudit({
    repSlug: context.repProfile.slug,
    eventType: "outbound.email.drafted",
    actor,
    sessionId: input.job.sessionId,
    messageId: message.id,
    channel: "email",
    summary: `Email draft prepared for ${recipient}`,
  });

  return { ok: true, outcome: "draft", message: mapOutboundMessage(message) };
}

export async function queueSmsFollowUpGate(input: {
  job: FollowUpJob;
  now: Date;
}): Promise<FollowUpGateResult> {
  const actor = input.job.scheduledBy ?? "follow-up-processor";
  const existing = await prisma.outboundMessage.findUnique({
    where: { followUpJobId: input.job.id },
  });

  if (existing) {
    if (existing.status === "draft" || existing.status === "approved") {
      return { ok: true, outcome: "draft", message: mapOutboundMessage(existing) };
    }
    if (existing.status === "pending_approval") {
      return { ok: true, outcome: "queued", message: mapOutboundMessage(existing) };
    }
    if (existing.status === "sent") {
      return { ok: true, outcome: "draft", message: mapOutboundMessage(existing) };
    }
    if (existing.status === "failed" || existing.status === "rejected") {
      return { ok: false, error: existing.failureReason ?? "Outbound SMS draft failed" };
    }
  }

  const context = await loadFollowUpJobContext(input.job);
  if (!context) return { ok: false, error: "Funnel session not found" };

  const lead = context.leadProfile;
  if (lead?.doNotContact || lead?.pipelineStage === "do_not_contact") {
    await logOutboundAudit({
      repSlug: context.repProfile.slug,
      eventType: "outbound.message.failed",
      actor,
      sessionId: input.job.sessionId,
      channel: "sms",
      summary: "Lead is marked do-not-contact",
    });
    return { ok: false, error: "Lead is marked do-not-contact" };
  }

  const consent = await assertOutreachConsent(input.job.sessionId, "sms");
  if (!consent.ok) {
    await logOutboundAudit({
      repSlug: context.repProfile.slug,
      eventType: "outbound.message.failed",
      actor,
      sessionId: input.job.sessionId,
      channel: "sms",
      summary: consent.reason,
    });
    return { ok: false, error: consent.reason };
  }

  const policy = await evaluateHermesActionForRep(context.repProfile.slug, "sms.send", {
    mode: "execute",
    sessionId: input.job.sessionId,
    leadHasConsent: true,
  });

  if (!policy) return { ok: false, error: "Hermes owner not found for SMS policy check" };
  if (policy.evaluation.decision === "blocked") {
    const reason = policy.evaluation.blockedReason ?? "Blocked by Hermes policy";
    await logOutboundAudit({
      repSlug: context.repProfile.slug,
      eventType: "outbound.message.failed",
      actor,
      sessionId: input.job.sessionId,
      channel: "sms",
      summary: reason,
    });
    return { ok: false, error: reason };
  }

  const recipient = lead?.phone?.trim() ?? context.phone?.trim();
  if (!recipient) return { ok: false, error: "Lead phone is required for SMS follow-up" };

  const draft = buildFollowUpMessage({
    channel: "sms",
    leadName: lead?.displayName ?? null,
    repName: context.repProfile.displayName,
    stepIndex: input.job.stepIndex,
  });
  const body = appendOptOutLanguage(draft.body, "sms");

  const message = await createOutboundMessageRecord({
    sessionId: input.job.sessionId,
    leadProfileId: lead?.id ?? null,
    repProfileId: context.repProfile.id,
    followUpJobId: input.job.id,
    channel: "sms",
    status: "pending_approval",
    recipient,
    body,
    optOutAppended: true,
    createdBy: actor,
  });

  if (message.status === "approved" || message.status === "draft") {
    return { ok: true, outcome: "draft", message: mapOutboundMessage(message) };
  }

  if (message.status === "pending_approval" && message.hermesActionId) {
    return { ok: true, outcome: "queued", message: mapOutboundMessage(message) };
  }

  const hermes = await submitHermesAction(context.repProfile.slug, actor, {
    actionKey: "sms.send",
    context: { mode: "execute", sessionId: input.job.sessionId, leadHasConsent: true },
    summary: `SMS follow-up draft for ${lead?.displayName ?? "lead"}`,
    targetId: lead?.id,
    payload: {
      message: body,
      outboundMessageId: message.id,
      followUpJobId: input.job.id,
    },
  });

  if (!hermes.ok) {
    await prisma.outboundMessage.update({
      where: { id: message.id },
      data: {
        status: "failed",
        failureReason: hermes.error,
      },
    });

    await markFollowUpJobFailed(input.job.id, input.now, hermes.error);

    await logOutboundAudit({
      repSlug: context.repProfile.slug,
      eventType: "outbound.message.failed",
      actor,
      sessionId: input.job.sessionId,
      messageId: message.id,
      channel: "sms",
      summary: hermes.error,
    });

    return { ok: false, error: hermes.error };
  }

  const queued = await prisma.outboundMessage.update({
    where: { id: message.id },
    data: {
      hermesActionId: hermes.action.id,
      status: "pending_approval",
    },
  });

  if (lead?.id) {
    await createOutboundReviewTask({
      leadProfileId: lead.id,
      channel: "sms",
      title: "Review SMS follow-up draft",
      description: "Owner approval is required before this SMS draft can advance.",
      createdBy: actor,
    });
  }

  await logOutboundAudit({
    repSlug: context.repProfile.slug,
    eventType:
      hermes.evaluation.decision === "approval_required"
        ? "outbound.sms.queued"
        : "outbound.sms.drafted",
    actor,
    sessionId: input.job.sessionId,
    messageId: message.id,
    channel: "sms",
    summary: "SMS draft queued for owner approval",
    actionId: hermes.action.id,
  });

  return { ok: true, outcome: "queued", message: mapOutboundMessage(queued) };
}

export async function listOutboundMessagesForSession(sessionId: string) {
  const rows = await prisma.outboundMessage.findMany({
    where: { sessionId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return rows.map(mapOutboundMessage);
}
