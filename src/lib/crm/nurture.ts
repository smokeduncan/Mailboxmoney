import type { FollowUpJob } from "@prisma/client";

import { prisma } from "@/lib/db";

import { createFollowUpJobRecord, mapFollowUpJob, type FollowUpJobRecord } from "@/lib/crm/follow-up";

import {
  executeEmailFollowUpGate,
  getOutboundMessageForFollowUpJob,
  queueSmsFollowUpGate,
} from "@/lib/crm/outbound-gates";
import {
  getAiCallForFollowUpJob,
  queueVoiceFollowUpGate,
} from "@/lib/crm/voice-gates";



export const NURTURE_SEQUENCE_KEY = "nurture-v1";



export const NURTURE_SEQUENCE_DELAYS_MS = [

  1 * 60 * 60 * 1000,

  24 * 60 * 60 * 1000,

  72 * 60 * 60 * 1000,

  7 * 24 * 60 * 60 * 1000,

] as const;



export type NurtureSequenceResult =

  | { ok: true; jobs: FollowUpJobRecord[]; alreadyScheduled: boolean }

  | { ok: false; error: string };



export function buildNurtureScheduleTimes(startAt: Date = new Date()): Date[] {

  return NURTURE_SEQUENCE_DELAYS_MS.map((delayMs) => new Date(startAt.getTime() + delayMs));

}



export async function hasActiveNurtureSequence(sessionId: string): Promise<boolean> {

  const existing = await prisma.followUpJob.findFirst({

    where: {

      sessionId,

      sequenceKey: NURTURE_SEQUENCE_KEY,

      status: { in: ["pending", "sent"] },

    },

    select: { id: true },

  });



  return Boolean(existing);

}



export async function scheduleNurtureSequence(input: {

  sessionId: string;

  channel?: "email" | "sms" | "voice";

  scheduledBy: string;

  startAt?: Date;

}): Promise<NurtureSequenceResult> {

  const channel = input.channel ?? "email";



  const session = await prisma.funnelSession.findUnique({

    where: { id: input.sessionId },

    include: {

      leadProfile: {

        select: {

          id: true,

          pipelineStage: true,

          doNotContact: true,

        },

      },

    },

  });



  if (!session) {

    return { ok: false, error: "Funnel session not found" };

  }



  if (session.leadProfile?.doNotContact || session.leadProfile?.pipelineStage === "do_not_contact") {

    return { ok: false, error: "Cannot schedule nurture for do-not-contact leads" };

  }



  const existing = await prisma.followUpJob.findMany({

    where: {

      sessionId: input.sessionId,

      sequenceKey: NURTURE_SEQUENCE_KEY,

    },

    orderBy: { stepIndex: "asc" },

  });



  if (existing.length > 0) {

    return {

      ok: true,

      jobs: existing.map(mapFollowUpJob),

      alreadyScheduled: true,

    };

  }



  const startAt = input.startAt ?? new Date();

  const scheduleTimes = buildNurtureScheduleTimes(startAt);



  const jobs: FollowUpJobRecord[] = [];



  for (let index = 0; index < scheduleTimes.length; index += 1) {

    const job = await createFollowUpJobRecord({

      sessionId: input.sessionId,

      channel,

      scheduledAt: scheduleTimes[index]!,

      scheduledBy: input.scheduledBy,

      sequenceKey: NURTURE_SEQUENCE_KEY,

      stepIndex: index + 1,

    });

    jobs.push(job);

  }



  return { ok: true, jobs, alreadyScheduled: false };

}



export async function scheduleNurtureSequenceIfMissing(input: {

  sessionId: string;

  channel?: "email" | "sms" | "voice";

  scheduledBy: string;

}) {

  const active = await hasActiveNurtureSequence(input.sessionId);

  if (active) return null;



  return scheduleNurtureSequence(input);

}



export type FollowUpProcessResult = {

  processed: number;

  sent: number;

  queued: number;

  failed: number;

  skippedFuture: number;

  results: Array<{

    jobId: string;

    status: "sent" | "queued" | "failed" | "skipped";

    reason?: string;

  }>;

};



async function markFollowUpJobFailed(input: {

  jobId: string;

  now: Date;

  reason: string;

}): Promise<boolean> {

  const updated = await prisma.followUpJob.updateMany({

    where: {

      id: input.jobId,

      status: "pending",

    },

    data: {

      status: "failed",

      processedAt: input.now,

      failureReason: input.reason,

    },

  });



  return updated.count === 1;

}



async function processFollowUpJob(job: FollowUpJob, now: Date) {

  const claim = await prisma.followUpJob.updateMany({

    where: {

      id: job.id,

      status: "pending",

      processedAt: null,

    },

    data: {

      processedAt: now,

    },

  });



  if (claim.count === 0) {

    const refreshed = await prisma.followUpJob.findUnique({ where: { id: job.id } });

    const existingOutbound = await getOutboundMessageForFollowUpJob(job.id);
    const existingVoiceCall = job.channel === "voice" ? await getAiCallForFollowUpJob(job.id) : null;



    if (refreshed?.status === "sent" || existingOutbound?.status === "draft" || existingOutbound?.status === "approved") {

      return { status: "sent" as const };

    }

    if (existingVoiceCall?.status === "approved" || existingVoiceCall?.status === "draft") {
      return { status: "sent" as const };
    }



    if (existingOutbound?.status === "pending_approval") {

      return { status: "queued" as const, reason: "Awaiting SMS owner approval" };

    }

    if (existingVoiceCall?.status === "pending_approval") {
      return { status: "queued" as const, reason: "Awaiting AI voice call owner approval" };
    }



    return { status: "skipped" as const, reason: "Follow-up job already processing" };

  }



  const existingOutbound = await getOutboundMessageForFollowUpJob(job.id);

  if (existingOutbound) {

    if (existingOutbound.status === "pending_approval") {

      return { status: "queued" as const, reason: "Awaiting SMS owner approval" };

    }

    if (existingOutbound.status === "draft" || existingOutbound.status === "approved") {

      await prisma.followUpJob.updateMany({

        where: { id: job.id, status: "pending" },

        data: { status: "sent", processedAt: now, failureReason: null },

      });

      return { status: "sent" as const };

    }

    if (existingOutbound.status === "sent") {

      await prisma.followUpJob.updateMany({

        where: { id: job.id, status: "pending" },

        data: { status: "sent", processedAt: now, failureReason: null },

      });

      return { status: "sent" as const };

    }

    if (existingOutbound.status === "rejected" || existingOutbound.status === "failed") {

      await markFollowUpJobFailed({

        jobId: job.id,

        now,

        reason: existingOutbound.failureReason ?? "Outbound message failed",

      });

      return {

        status: "failed" as const,

        reason: existingOutbound.failureReason ?? "Outbound message failed",

      };

    }

  }



  const existingVoiceCall =
    job.channel === "voice" ? await getAiCallForFollowUpJob(job.id) : null;

  if (existingVoiceCall) {
    if (existingVoiceCall.status === "pending_approval") {
      return { status: "queued" as const, reason: "Awaiting AI voice call owner approval" };
    }

    if (existingVoiceCall.status === "draft" || existingVoiceCall.status === "approved") {
      await prisma.followUpJob.updateMany({
        where: { id: job.id, status: "pending" },
        data: { status: "sent", processedAt: now, failureReason: null },
      });
      return { status: "sent" as const };
    }

    if (existingVoiceCall.status === "cancelled" || existingVoiceCall.status === "failed") {
      await markFollowUpJobFailed({
        jobId: job.id,
        now,
        reason: existingVoiceCall.failureReason ?? "AI voice call draft failed",
      });
      return {
        status: "failed" as const,
        reason: existingVoiceCall.failureReason ?? "AI voice call draft failed",
      };
    }
  }



  if (job.channel === "email") {
    const result = await executeEmailFollowUpGate({ job, now });
    if (!result.ok) {
      await markFollowUpJobFailed({ jobId: job.id, now, reason: result.error });
      return { status: "failed" as const, reason: result.error };
    }
    return { status: result.outcome === "queued" ? ("queued" as const) : ("sent" as const) };
  }

  if (job.channel === "sms") {
    const result = await queueSmsFollowUpGate({ job, now });
    if (!result.ok) {
      await markFollowUpJobFailed({ jobId: job.id, now, reason: result.error });
      return { status: "failed" as const, reason: result.error };
    }
    return { status: result.outcome === "queued" ? ("queued" as const) : ("sent" as const) };
  }

  if (job.channel === "voice") {
    const result = await queueVoiceFollowUpGate({ job, now });
    if (!result.ok) {
      await markFollowUpJobFailed({ jobId: job.id, now, reason: result.error });
      return { status: "failed" as const, reason: result.error };
    }
    return { status: result.outcome === "queued" ? ("queued" as const) : ("sent" as const) };
  }

  await markFollowUpJobFailed({
    jobId: job.id,
    now,
    reason: `Channel ${job.channel} is not enabled in v1 follow-up gates`,
  });
  return {
    status: "failed" as const,
    reason: `Channel ${job.channel} is not enabled in v1 follow-up gates`,
  };
}



export async function processPendingFollowUpJobs(now = new Date()): Promise<FollowUpProcessResult> {

  const dueJobs = await prisma.followUpJob.findMany({

    where: {

      status: "pending",

      scheduledAt: { lte: now },

    },

    orderBy: { scheduledAt: "asc" },

    take: 100,

  });



  const result: FollowUpProcessResult = {

    processed: 0,

    sent: 0,

    queued: 0,

    failed: 0,

    skippedFuture: 0,

    results: [],

  };



  for (const job of dueJobs) {

    result.processed += 1;



    if (job.scheduledAt > now) {

      result.skippedFuture += 1;

      result.results.push({ jobId: job.id, status: "skipped", reason: "Not yet due" });

      continue;

    }



    let outcome: Awaited<ReturnType<typeof processFollowUpJob>>;

    try {

      outcome = await processFollowUpJob(job, now);

    } catch (error) {

      const reason = error instanceof Error ? error.message : "Follow-up processing failed";

      await markFollowUpJobFailed({ jobId: job.id, now, reason });

      outcome = { status: "failed", reason };

    }



    if (outcome.status === "skipped") {

      result.results.push({ jobId: job.id, status: "skipped", reason: outcome.reason });

      continue;

    }



    if (outcome.status === "sent") {

      result.sent += 1;

      result.results.push({ jobId: job.id, status: "sent" });

      continue;

    }



    if (outcome.status === "queued") {

      result.queued += 1;

      result.results.push({ jobId: job.id, status: "queued", reason: outcome.reason });

      continue;

    }



    result.failed += 1;

    result.results.push({ jobId: job.id, status: "failed", reason: outcome.reason });

  }



  return result;

}


