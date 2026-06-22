/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { getRepBySlug } from "@/lib/rep";
import { recordConsent, revokeConsent } from "@/lib/crm/consent";
import { queueVoiceFollowUpGate } from "@/lib/crm/voice-gates";
import { ensureHermesAuthorization } from "@/lib/hermes/authorization";
import { POST as POST_APPROVE } from "@/app/api/hermes/approvals/[id]/approve/route";
import { POST as POST_REJECT } from "@/app/api/hermes/approvals/[id]/reject/route";
import { env } from "@/lib/env";

const hasDatabase = Boolean(env.databaseUrl);

let mockSession = {
  repSlug: "benjamin-smokovich",
  displayName: "Benjamin Smokovich",
};

vi.mock("@/lib/dashboard-auth", () => ({
  getDashboardSession: vi.fn(async () => mockSession),
  getDashboardSessionForApiRequest: vi.fn(async () => mockSession),
  getDashboardSessionFromBearerHeaders: vi.fn(async () => null),
}));

describe.skipIf(!hasDatabase)("AI voice call gates", () => {
  const sessionIds: string[] = [];
  let repProfileId = "";

  beforeAll(async () => {
    const rep = await getRepBySlug("benjamin-smokovich");
    if (!rep) throw new Error("Seed rep missing");
    repProfileId = rep.id;

    const owner = await prisma.user.findFirst({
      where: { profile: { slug: "benjamin-smokovich" } },
      select: { id: true },
    });
    if (!owner) throw new Error("Seed owner missing");

    const manifest = await ensureHermesAuthorization(owner.id);
    await prisma.hermesAuthorization.update({
      where: { ownerUserId: owner.id },
      data: {
        limits: {
          ...manifest.limits,
          maxDailyOutboundMessages: 500,
          maxDailyAiCalls: 500,
        },
      },
    });
  });

  afterAll(async () => {
    for (const sessionId of sessionIds) {
      const calls = await prisma.aiCall.findMany({
        where: { sessionId },
        select: { hermesActionId: true },
      });
      const actionIds = calls
        .map((call) => call.hermesActionId)
        .filter((value): value is string => Boolean(value));

      if (actionIds.length > 0) {
        await prisma.hermesApproval.deleteMany({ where: { actionId: { in: actionIds } } });
        await prisma.hermesAuditLog.deleteMany({ where: { actionId: { in: actionIds } } });
        await prisma.hermesAction.deleteMany({ where: { id: { in: actionIds } } });
      }

      await prisma.aiCall.deleteMany({ where: { sessionId } });
      await prisma.followUpJob.deleteMany({ where: { sessionId } });
      await prisma.consentRecord.deleteMany({ where: { sessionId } });
      await prisma.leadTask.deleteMany({ where: { leadProfile: { sessionId } } });
      await prisma.funnelSession.delete({ where: { id: sessionId } }).catch(() => undefined);
    }
  });

  async function createLeadSession(input: {
    phone?: string;
    withVoiceConsent?: boolean;
    doNotContact?: boolean;
  }) {
    const session = await prisma.funnelSession.create({
      data: {
        repProfileId,
        phone: input.phone,
        leadProfile: {
          create: {
            repProfileId,
            displayName: "Voice Gate Lead",
            phone: input.phone,
            pipelineStage: input.doNotContact ? "do_not_contact" : "nurture",
            doNotContact: input.doNotContact ?? false,
          },
        },
      },
      include: { leadProfile: true },
    });

    sessionIds.push(session.id);

    if (input.withVoiceConsent) {
      await recordConsent({
        sessionId: session.id,
        channel: "voice",
        granted: true,
        source: "test",
        recordedBy: "Benjamin Smokovich",
      });
    }

    return session;
  }

  async function runVoiceGateForJob(jobId: string) {
    const job = await prisma.followUpJob.findUniqueOrThrow({ where: { id: jobId } });
    return queueVoiceFollowUpGate({ job, now: new Date("2026-06-10T12:00:00.000Z") });
  }

  it("blocks AI voice call without consent", async () => {
    const session = await createLeadSession({ phone: "+15555551001" });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "voice",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    const jobRow = await prisma.followUpJob.findUniqueOrThrow({ where: { id: job.id } });
    const result = await queueVoiceFollowUpGate({
      job: jobRow,
      now: new Date("2026-06-10T12:00:00.000Z"),
    });
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });
    const calls = await prisma.aiCall.findMany({ where: { sessionId: session.id } });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/consent/i);
    expect(updatedJob?.status).toBe("pending");
    expect(calls).toHaveLength(0);
  });

  it("creates pending approval AI call draft and review task with consent", async () => {
    const session = await createLeadSession({
      phone: "+15555551002",
      withVoiceConsent: true,
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "voice",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    const jobRow = await prisma.followUpJob.findUniqueOrThrow({ where: { id: job.id } });
    const result = await queueVoiceFollowUpGate({
      job: jobRow,
      now: new Date("2026-06-10T12:00:00.000Z"),
    });
    const call = await prisma.aiCall.findFirst({ where: { followUpJobId: job.id } });
    const task = await prisma.leadTask.findFirst({
      where: {
        leadProfileId: session.leadProfile!.id,
        title: "Review AI voice call draft",
      },
    });
    const approval = call?.hermesActionId
      ? await prisma.hermesApproval.findFirst({
          where: { actionId: call.hermesActionId, status: "pending" },
        })
      : null;

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.outcome).toBe("queued");
    expect(call?.status).toBe("pending_approval");
    expect(call?.script).toMatch(/Rankhackers/);
    expect(call?.providerRef).toBeNull();
    expect(call?.startedAt).toBeNull();
    expect(task).toBeTruthy();
    expect(approval).toBeTruthy();
  });

  it("fails safely for do-not-contact leads", async () => {
    const session = await createLeadSession({
      phone: "+15555551003",
      withVoiceConsent: true,
      doNotContact: true,
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "voice",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    const jobRow = await prisma.followUpJob.findUniqueOrThrow({ where: { id: job.id } });
    const result = await queueVoiceFollowUpGate({
      job: jobRow,
      now: new Date("2026-06-10T12:00:00.000Z"),
    });
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/do-not-contact/i);
    expect(updatedJob?.status).toBe("pending");
  });

  it("fails safely when consent was revoked", async () => {
    const session = await createLeadSession({
      phone: "+15555551004",
      withVoiceConsent: true,
    });

    await revokeConsent({
      sessionId: session.id,
      channel: "voice",
      source: "test-revoke",
      recordedBy: "Benjamin Smokovich",
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "voice",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    const jobRow = await prisma.followUpJob.findUniqueOrThrow({ where: { id: job.id } });
    const result = await queueVoiceFollowUpGate({
      job: jobRow,
      now: new Date("2026-06-10T12:00:00.000Z"),
    });
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/consent/i);
    expect(updatedJob?.status).toBe("pending");
  });

  it("approves AI call draft without placing a provider call", async () => {
    const session = await createLeadSession({
      phone: "+15555551005",
      withVoiceConsent: true,
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "voice",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    await runVoiceGateForJob(job.id);
    const call = await prisma.aiCall.findFirstOrThrow({ where: { followUpJobId: job.id } });
    const approval = await prisma.hermesApproval.findFirstOrThrow({
      where: { actionId: call.hermesActionId! },
    });

    const approveResponse = await POST_APPROVE(
      new Request("http://localhost/api/hermes/approvals/x/approve", { method: "POST" }),
      { params: Promise.resolve({ id: approval.id }) },
    );

    expect(approveResponse.status).toBe(200);

    const updatedCall = await prisma.aiCall.findUnique({ where: { id: call.id } });
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });

    expect(updatedCall?.status).toBe("approved");
    expect(updatedCall?.approvedAt).not.toBeNull();
    expect(updatedCall?.providerRef).toBeNull();
    expect(updatedCall?.startedAt).toBeNull();
    expect(updatedJob?.status).toBe("sent");
  });

  it("marks rejected AI call as cancelled", async () => {
    mockSession = { repSlug: "benjamin-smokovich", displayName: "Benjamin Smokovich" };

    const session = await createLeadSession({
      phone: "+15555551006",
      withVoiceConsent: true,
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "voice",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    await runVoiceGateForJob(job.id);
    const call = await prisma.aiCall.findFirstOrThrow({ where: { followUpJobId: job.id } });
    const approval = await prisma.hermesApproval.findFirstOrThrow({
      where: { actionId: call.hermesActionId! },
    });

    const rejectResponse = await POST_REJECT(
      new Request("http://localhost/api/hermes/approvals/x/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Not approved for voice test" }),
      }),
      { params: Promise.resolve({ id: approval.id }) },
    );

    expect(rejectResponse.status).toBe(200);

    const updatedCall = await prisma.aiCall.findUnique({ where: { id: call.id } });
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });

    expect(updatedCall?.status).toBe("cancelled");
    expect(updatedJob?.status).toBe("failed");
  });

  it("does not duplicate AI call records across concurrent processors", async () => {
    const session = await createLeadSession({
      phone: "+15555551007",
      withVoiceConsent: true,
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "voice",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    const jobRow = await prisma.followUpJob.findUniqueOrThrow({ where: { id: job.id } });
    const [firstResult, secondResult] = await Promise.all([
      queueVoiceFollowUpGate({ job: jobRow, now: new Date("2026-06-10T12:00:00.000Z") }),
      queueVoiceFollowUpGate({ job: jobRow, now: new Date("2026-06-10T12:00:00.000Z") }),
    ]);

    const callCount = await prisma.aiCall.count({ where: { followUpJobId: job.id } });

    expect(callCount).toBe(1);
    expect(firstResult.ok || secondResult.ok).toBe(true);
  });
});
