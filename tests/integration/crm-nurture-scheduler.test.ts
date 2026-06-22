/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { getRepBySlug } from "@/lib/rep";
import { recordConsent } from "@/lib/crm/consent";
import { ensureHermesAuthorization } from "@/lib/hermes/authorization";
import {
  NURTURE_SEQUENCE_KEY,
  processPendingFollowUpJobs,
  scheduleNurtureSequence,
} from "@/lib/crm/nurture";
import { POST as POST_NURTURE } from "@/app/api/crm/leads/[id]/nurture/route";
import { POST as POST_CRON } from "@/app/api/cron/follow-up-jobs/route";
import { env } from "@/lib/env";

const hasDatabase = Boolean(env.databaseUrl);

const mockSession = {
  repSlug: "benjamin-smokovich",
  displayName: "Benjamin Smokovich",
};

vi.mock("@/lib/dashboard-auth", () => ({
  getDashboardSession: vi.fn(async () => mockSession),
  getDashboardSessionForApiRequest: vi.fn(async () => mockSession),
  getDashboardSessionFromBearerHeaders: vi.fn(async () => null),
}));

describe.skipIf(!hasDatabase)("Nurture scheduler", () => {
  let sessionId = "";
  let ownerUserId = "";

  beforeAll(async () => {
    const rep = await getRepBySlug("benjamin-smokovich");
    if (!rep) throw new Error("Seed rep missing");

    const owner = await prisma.user.findFirst({
      where: { profile: { slug: "benjamin-smokovich" } },
      select: { id: true },
    });
    if (!owner) throw new Error("Seed owner missing");
    ownerUserId = owner.id;
    await ensureHermesAuthorization(ownerUserId);

    const session = await prisma.funnelSession.create({
      data: {
        repProfileId: rep.id,
        status: "nurture",
        leadProfile: {
          create: {
            repProfileId: rep.id,
            displayName: "Nurture Scheduler Lead",
            pipelineStage: "nurture",
          },
        },
      },
      include: { leadProfile: true },
    });

    sessionId = session.id;
  });

  afterAll(async () => {
    if (!sessionId) return;

    await prisma.leadTask.deleteMany({
      where: { leadProfile: { sessionId } },
    });
    await prisma.followUpJob.deleteMany({ where: { sessionId } });
    await prisma.consentRecord.deleteMany({ where: { sessionId } });
    await prisma.funnelSession.delete({ where: { id: sessionId } }).catch(() => undefined);
  });

  it("creates four nurture jobs at 1h, 24h, 72h, and 7d", async () => {
    const startAt = new Date("2026-06-10T10:00:00.000Z");
    const result = await scheduleNurtureSequence({
      sessionId,
      channel: "email",
      scheduledBy: "test",
      startAt,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.jobs).toHaveLength(4);
    expect(result.jobs.every((job) => job.sequenceKey === NURTURE_SEQUENCE_KEY)).toBe(true);
    expect(result.jobs.map((job) => job.stepIndex)).toEqual([1, 2, 3, 4]);
    expect(result.jobs[0]?.scheduledAt).toBe("2026-06-10T11:00:00.000Z");
    expect(result.jobs[3]?.scheduledAt).toBe("2026-06-17T10:00:00.000Z");
  });

  it("does not duplicate an existing nurture sequence", async () => {
    const second = await scheduleNurtureSequence({
      sessionId,
      channel: "email",
      scheduledBy: "test",
    });

    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.alreadyScheduled).toBe(true);
    expect(second.jobs).toHaveLength(4);
  });

  it("does not process jobs before scheduled time", async () => {
    const futureSession = await prisma.funnelSession.create({
      data: {
        repProfileId: (await getRepBySlug("benjamin-smokovich"))!.id,
        leadProfile: {
          create: {
            repProfileId: (await getRepBySlug("benjamin-smokovich"))!.id,
            pipelineStage: "nurture",
          },
        },
      },
    });

    await scheduleNurtureSequence({
      sessionId: futureSession.id,
      channel: "email",
      scheduledBy: "test",
      startAt: new Date("2099-01-01T00:00:00.000Z"),
    });

    const processed = await processPendingFollowUpJobs(new Date("2026-06-10T12:00:00.000Z"));
    const futureJobs = await prisma.followUpJob.findMany({
      where: { sessionId: futureSession.id, status: "pending" },
    });

    expect(futureJobs).toHaveLength(4);
    expect(processed.results.some((item) => futureJobs.some((job) => job.id === item.jobId))).toBe(
      false,
    );

    await prisma.followUpJob.deleteMany({ where: { sessionId: futureSession.id } });
    await prisma.funnelSession.delete({ where: { id: futureSession.id } });
  });

  it("fails safely when consent is missing at execution time", async () => {
    const dueSession = await prisma.funnelSession.create({
      data: {
        repProfileId: (await getRepBySlug("benjamin-smokovich"))!.id,
        leadProfile: {
          create: {
            repProfileId: (await getRepBySlug("benjamin-smokovich"))!.id,
            pipelineStage: "nurture",
          },
        },
      },
    });

    await prisma.followUpJob.create({
      data: {
        sessionId: dueSession.id,
        channel: "email",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        sequenceKey: NURTURE_SEQUENCE_KEY,
        stepIndex: 1,
        scheduledBy: "test",
      },
    });

    const processed = await processPendingFollowUpJobs(new Date("2026-06-10T12:00:00.000Z"));
    const failedJob = await prisma.followUpJob.findFirst({
      where: { sessionId: dueSession.id },
    });

    expect(processed.failed).toBeGreaterThan(0);
    expect(failedJob?.status).toBe("failed");
    expect(failedJob?.failureReason).toMatch(/consent/i);

    await prisma.followUpJob.deleteMany({ where: { sessionId: dueSession.id } });
    await prisma.funnelSession.delete({ where: { id: dueSession.id } });
  });

  it("marks due jobs sent when consent exists and does not repeat completed jobs", async () => {
    const readySession = await prisma.funnelSession.create({
      data: {
        repProfileId: (await getRepBySlug("benjamin-smokovich"))!.id,
        leadProfile: {
          create: {
            repProfileId: (await getRepBySlug("benjamin-smokovich"))!.id,
            pipelineStage: "nurture",
            email: "nurture-ready@example.com",
          },
        },
      },
    });

    await recordConsent({
      sessionId: readySession.id,
      channel: "email",
      granted: true,
      source: "prospect-volunteered",
      recordedBy: "Benjamin Smokovich",
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: readySession.id,
        channel: "email",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        sequenceKey: NURTURE_SEQUENCE_KEY,
        stepIndex: 2,
        scheduledBy: "test",
      },
    });

    await processPendingFollowUpJobs(new Date("2026-06-10T12:00:00.000Z"));
    const afterFirst = await prisma.followUpJob.findUnique({ where: { id: job.id } });

    expect(afterFirst?.status).toBe("sent");
    expect(afterFirst?.processedAt).not.toBeNull();

    const secondRun = await processPendingFollowUpJobs(new Date("2026-06-10T12:00:00.000Z"));
    const outboundCount = await prisma.outboundMessage.count({ where: { followUpJobId: job.id } });
    expect(secondRun.results.some((item) => item.jobId === job.id)).toBe(false);
    expect(outboundCount).toBe(1);

    await prisma.outboundMessage.deleteMany({ where: { sessionId: readySession.id } });
    await prisma.consentRecord.deleteMany({ where: { sessionId: readySession.id } });
    await prisma.followUpJob.deleteMany({ where: { sessionId: readySession.id } });
    await prisma.funnelSession.delete({ where: { id: readySession.id } });
  });

  it("does not double-process the same due job across concurrent processors", async () => {
    const rep = (await getRepBySlug("benjamin-smokovich"))!;
    const raceSession = await prisma.funnelSession.create({
      data: {
        repProfileId: rep.id,
        leadProfile: {
          create: {
            repProfileId: rep.id,
            pipelineStage: "nurture",
            email: "race-ready@example.com",
          },
        },
      },
      include: { leadProfile: true },
    });

    await recordConsent({
      sessionId: raceSession.id,
      channel: "email",
      granted: true,
      source: "prospect-volunteered",
      recordedBy: "Benjamin Smokovich",
    });

    const raceJob = await prisma.followUpJob.create({
      data: {
        sessionId: raceSession.id,
        channel: "email",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        sequenceKey: NURTURE_SEQUENCE_KEY,
        stepIndex: 3,
        scheduledBy: "test",
      },
    });

    await Promise.all([
      processPendingFollowUpJobs(new Date("2026-06-10T12:00:00.000Z")),
      processPendingFollowUpJobs(new Date("2026-06-10T12:00:00.000Z")),
    ]);

    const outboundCount = await prisma.outboundMessage.count({
      where: { followUpJobId: raceJob.id, status: "draft" },
    });
    const finalJob = await prisma.followUpJob.findUnique({ where: { id: raceJob.id } });

    expect(outboundCount).toBe(1);
    expect(finalJob?.status).toBe("sent");

    await prisma.outboundMessage.deleteMany({ where: { sessionId: raceSession.id } });
    await prisma.consentRecord.deleteMany({ where: { sessionId: raceSession.id } });
    await prisma.followUpJob.deleteMany({ where: { sessionId: raceSession.id } });
    await prisma.funnelSession.delete({ where: { id: raceSession.id } });
  });

  it("schedules nurture through the CRM API", async () => {
    const freshSession = await prisma.funnelSession.create({
      data: {
        repProfileId: (await getRepBySlug("benjamin-smokovich"))!.id,
        leadProfile: {
          create: {
            repProfileId: (await getRepBySlug("benjamin-smokovich"))!.id,
            pipelineStage: "nurture",
          },
        },
      },
      include: { leadProfile: true },
    });

    const response = await POST_NURTURE(
      new Request("http://localhost/api/crm/leads/x/nurture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "email" }),
      }),
      { params: Promise.resolve({ id: freshSession.leadProfile!.id }) },
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as { jobs: Array<{ stepIndex: number | null }> };
    expect(json.jobs).toHaveLength(4);

    await prisma.followUpJob.deleteMany({ where: { sessionId: freshSession.id } });
    await prisma.funnelSession.delete({ where: { id: freshSession.id } });
  });

  it("requires cron secret to process jobs", async () => {
    const previous = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "test-cron-secret";

    try {
      const unauthorized = await POST_CRON(
        new Request("http://localhost/api/cron/follow-up-jobs", { method: "POST" }),
      );
      expect(unauthorized.status).toBe(401);

      const authorized = await POST_CRON(
        new Request("http://localhost/api/cron/follow-up-jobs", {
          method: "POST",
          headers: { "x-cron-secret": "test-cron-secret" },
        }),
      );
      expect(authorized.status).toBe(200);
    } finally {
      if (previous === undefined) {
        delete process.env.CRON_SECRET;
      } else {
        process.env.CRON_SECRET = previous;
      }
    }
  });
});
