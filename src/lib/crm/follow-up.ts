import type { FollowUpChannel } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  assertOutreachConsent,
  followUpToConsentChannel,
  type ConsentChannel,
} from "@/lib/crm/consent";

export type FollowUpJobRecord = {
  id: string;
  sessionId: string;
  channel: FollowUpChannel;
  scheduledAt: string;
  status: string;
  sequenceKey: string | null;
  stepIndex: number | null;
  scheduledBy: string | null;
  processedAt: string | null;
  failureReason: string | null;
  createdAt: string;
};

export type FollowUpScheduleResult =
  | { ok: true; job: FollowUpJobRecord }
  | { ok: false; error: string; blockedByConsent: boolean };

export type AiCallScheduleResult =
  | {
      ok: true;
      call: {
        id: string;
        sessionId: string;
        phone: string;
        scheduledAt: string;
        status: string;
        createdAt: string;
      };
    }
  | { ok: false; error: string; blockedByConsent: boolean };

type ConsentBlockedResult = {
  ok: false;
  error: string;
  blockedByConsent: true;
};

export function mapFollowUpJob(row: {
  id: string;
  sessionId: string;
  channel: FollowUpChannel;
  scheduledAt: Date;
  status: string;
  sequenceKey: string | null;
  stepIndex: number | null;
  scheduledBy: string | null;
  processedAt: Date | null;
  failureReason: string | null;
  createdAt: Date;
}): FollowUpJobRecord {
  return {
    id: row.id,
    sessionId: row.sessionId,
    channel: row.channel,
    scheduledAt: row.scheduledAt.toISOString(),
    status: row.status,
    sequenceKey: row.sequenceKey,
    stepIndex: row.stepIndex,
    scheduledBy: row.scheduledBy,
    processedAt: row.processedAt?.toISOString() ?? null,
    failureReason: row.failureReason,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapAiCall(row: {
  id: string;
  sessionId: string;
  phone: string;
  scheduledAt: Date;
  status: string;
  createdAt: Date;
}) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    phone: row.phone,
    scheduledAt: row.scheduledAt.toISOString(),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

async function gateOutreachChannel(
  sessionId: string,
  channel: ConsentChannel,
): Promise<ConsentBlockedResult | null> {
  const consent = await assertOutreachConsent(sessionId, channel);
  if (consent.ok) return null;

  return {
    ok: false,
    error: consent.reason,
    blockedByConsent: true,
  };
}

export async function createFollowUpJobRecord(input: {
  sessionId: string;
  channel: FollowUpChannel;
  scheduledAt: Date;
  scheduledBy?: string;
  sequenceKey?: string;
  stepIndex?: number;
}) {
  const job = await prisma.followUpJob.create({
    data: {
      sessionId: input.sessionId,
      channel: input.channel,
      scheduledAt: input.scheduledAt,
      status: "pending",
      scheduledBy: input.scheduledBy ?? null,
      sequenceKey: input.sequenceKey ?? null,
      stepIndex: input.stepIndex ?? null,
    },
  });

  return mapFollowUpJob(job);
}

export async function scheduleFollowUpJob(input: {
  sessionId: string;
  channel: FollowUpChannel;
  scheduledAt: Date;
  scheduledBy: string;
}): Promise<FollowUpScheduleResult> {
  const session = await prisma.funnelSession.findUnique({
    where: { id: input.sessionId },
    select: { id: true },
  });

  if (!session) {
    return { ok: false, error: "Funnel session not found", blockedByConsent: false };
  }

  const consentChannel = followUpToConsentChannel(input.channel);
  const blocked = await gateOutreachChannel(input.sessionId, consentChannel);
  if (blocked) return blocked;

  const job = await createFollowUpJobRecord(input);
  return { ok: true, job };
}

export async function scheduleAiVoiceCall(input: {
  sessionId: string;
  phone: string;
  scheduledAt: Date;
  scheduledBy: string;
}): Promise<AiCallScheduleResult> {
  const session = await prisma.funnelSession.findUnique({
    where: { id: input.sessionId },
    select: { id: true, repProfileId: true },
  });

  if (!session) {
    return { ok: false, error: "Funnel session not found", blockedByConsent: false };
  }

  const blocked = await gateOutreachChannel(input.sessionId, "voice");
  if (blocked) {
    return {
      ok: false,
      error: blocked.error,
      blockedByConsent: true,
    };
  }

  const call = await prisma.aiCall.create({
    data: {
      sessionId: input.sessionId,
      repProfileId: session.repProfileId,
      phone: input.phone.trim(),
      scheduledAt: input.scheduledAt,
      status: "draft",
      script: "",
      createdBy: input.scheduledBy,
    },
  });

  return { ok: true, call: mapAiCall(call) };
}

export async function scheduleEmailFollowUp(input: {
  sessionId: string;
  scheduledAt: Date;
  scheduledBy: string;
}) {
  return scheduleFollowUpJob({
    sessionId: input.sessionId,
    channel: "email",
    scheduledAt: input.scheduledAt,
    scheduledBy: input.scheduledBy,
  });
}

export async function scheduleSmsFollowUp(input: {
  sessionId: string;
  scheduledAt: Date;
  scheduledBy: string;
}) {
  return scheduleFollowUpJob({
    sessionId: input.sessionId,
    channel: "sms",
    scheduledAt: input.scheduledAt,
    scheduledBy: input.scheduledBy,
  });
}

export async function listFollowUpJobsForSession(sessionId: string): Promise<FollowUpJobRecord[]> {
  const rows = await prisma.followUpJob.findMany({
    where: { sessionId },
    orderBy: [{ scheduledAt: "asc" }, { stepIndex: "asc" }],
  });

  return rows.map(mapFollowUpJob);
}
