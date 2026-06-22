/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { getRepBySlug } from "@/lib/rep";
import { recordConsent, revokeConsent } from "@/lib/crm/consent";
import { executeEmailFollowUpGate, queueSmsFollowUpGate } from "@/lib/crm/outbound-gates";
import * as outboundDelivery from "@/lib/crm/outbound-delivery";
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

describe.skipIf(!hasDatabase)("Email and SMS gates", () => {
  const sessionIds: string[] = [];
  let repProfileId = "";

  beforeAll(async () => {
    vi.spyOn(outboundDelivery, "deliverEmailMessage").mockResolvedValue({
      ok: true,
      providerRef: "should-not-be-called",
      mode: "dry_run",
    });
    vi.spyOn(outboundDelivery, "deliverSmsMessage").mockResolvedValue({
      ok: true,
      providerRef: "should-not-be-called",
      mode: "dry_run",
    });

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
    vi.restoreAllMocks();

    for (const sessionId of sessionIds) {
      const messages = await prisma.outboundMessage.findMany({
        where: { sessionId },
        select: { hermesActionId: true },
      });
      const actionIds = messages
        .map((message) => message.hermesActionId)
        .filter((value): value is string => Boolean(value));

      if (actionIds.length > 0) {
        await prisma.hermesApproval.deleteMany({ where: { actionId: { in: actionIds } } });
        await prisma.hermesAuditLog.deleteMany({ where: { actionId: { in: actionIds } } });
        await prisma.hermesAction.deleteMany({ where: { id: { in: actionIds } } });
      }

      await prisma.outboundMessage.deleteMany({ where: { sessionId } });
      await prisma.followUpJob.deleteMany({ where: { sessionId } });
      await prisma.consentRecord.deleteMany({ where: { sessionId } });
      await prisma.leadTask.deleteMany({ where: { leadProfile: { sessionId } } });
      await prisma.funnelSession.delete({ where: { id: sessionId } }).catch(() => undefined);
    }
  });

  async function createLeadSession(input: {
    email?: string;
    phone?: string;
    withEmailConsent?: boolean;
    withSmsConsent?: boolean;
    doNotContact?: boolean;
  }) {
    const session = await prisma.funnelSession.create({
      data: {
        repProfileId,
        phone: input.phone,
        leadProfile: {
          create: {
            repProfileId,
            displayName: "Gate Test Lead",
            email: input.email,
            phone: input.phone,
            pipelineStage: input.doNotContact ? "do_not_contact" : "nurture",
            doNotContact: input.doNotContact ?? false,
          },
        },
      },
      include: { leadProfile: true },
    });

    sessionIds.push(session.id);

    if (input.withEmailConsent) {
      await recordConsent({
        sessionId: session.id,
        channel: "email",
        granted: true,
        source: "test",
        recordedBy: "Benjamin Smokovich",
      });
    }

    if (input.withSmsConsent) {
      await recordConsent({
        sessionId: session.id,
        channel: "sms",
        granted: true,
        source: "test",
        recordedBy: "Benjamin Smokovich",
      });
    }

    return session;
  }

  async function runGateForJob(jobId: string) {
    const job = await prisma.followUpJob.findUniqueOrThrow({ where: { id: jobId } });
    const now = new Date("2026-06-10T12:00:00.000Z");
    if (job.channel === "email") return executeEmailFollowUpGate({ job, now });
    if (job.channel === "sms") return queueSmsFollowUpGate({ job, now });
    throw new Error(`Unsupported channel ${job.channel}`);
  }

  it("blocks email draft without consent", async () => {
    const session = await createLeadSession({ email: "gate-test@example.com" });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "email",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    const jobRow = await prisma.followUpJob.findUniqueOrThrow({ where: { id: job.id } });
    const result = await executeEmailFollowUpGate({
      job: jobRow,
      now: new Date("2026-06-10T12:00:00.000Z"),
    });
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });
    const messages = await prisma.outboundMessage.findMany({ where: { sessionId: session.id } });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/consent/i);
    expect(updatedJob?.status).toBe("pending");
    expect(messages).toHaveLength(0);
    expect(outboundDelivery.deliverEmailMessage).not.toHaveBeenCalled();
  });

  it("creates a reviewable email draft and task when consent exists", async () => {
    const session = await createLeadSession({
      email: "gate-consented@example.com",
      withEmailConsent: true,
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "email",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    const result = await runGateForJob(job.id);
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });
    const message = await prisma.outboundMessage.findFirst({ where: { followUpJobId: job.id } });
    const task = await prisma.leadTask.findFirst({
      where: {
        leadProfileId: session.leadProfile!.id,
        title: "Review email follow-up draft",
      },
    });
    const audit = await prisma.hermesAuditLog.findFirst({
      where: { eventType: "outbound.email.drafted" },
      orderBy: { createdAt: "desc" },
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.outcome).toBe("draft");
    expect(updatedJob?.status).toBe("sent");
    expect(message?.status).toBe("draft");
    expect(message?.sentAt).toBeNull();
    expect(message?.providerRef).toBeNull();
    expect(message?.optOutAppended).toBe(true);
    expect(message?.recipient).toBe("gate-consented@example.com");
    expect(task).toBeTruthy();
    expect(audit).toBeTruthy();
    expect(outboundDelivery.deliverEmailMessage).not.toHaveBeenCalled();
  });

  it("queues SMS for owner approval without sending", async () => {
    const session = await createLeadSession({
      phone: "+15555550123",
      withSmsConsent: true,
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "sms",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    const result = await runGateForJob(job.id);
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });
    const message = await prisma.outboundMessage.findFirst({ where: { followUpJobId: job.id } });
    const approval = message?.hermesActionId
      ? await prisma.hermesApproval.findFirst({
          where: { actionId: message.hermesActionId, status: "pending" },
        })
      : null;
    const task = await prisma.leadTask.findFirst({
      where: {
        leadProfileId: session.leadProfile!.id,
        title: "Review SMS follow-up draft",
      },
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.outcome).toBe("queued");
    expect(updatedJob?.status).toBe("pending");
    expect(message?.status).toBe("pending_approval");
    expect(message?.sentAt).toBeNull();
    expect(approval).toBeTruthy();
    expect(task).toBeTruthy();
    expect(outboundDelivery.deliverSmsMessage).not.toHaveBeenCalled();
  });

  it("fails safely when consent was revoked", async () => {
    const session = await createLeadSession({
      email: "revoked@example.com",
      withEmailConsent: true,
    });

    await revokeConsent({
      sessionId: session.id,
      channel: "email",
      source: "test-revoke",
      recordedBy: "Benjamin Smokovich",
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "email",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    const jobRow = await prisma.followUpJob.findUniqueOrThrow({ where: { id: job.id } });
    const result = await executeEmailFollowUpGate({
      job: jobRow,
      now: new Date("2026-06-10T12:00:00.000Z"),
    });
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/consent/i);
    expect(updatedJob?.status).toBe("pending");
  });

  it("fails safely for do-not-contact leads", async () => {
    const session = await createLeadSession({
      email: "dnc@example.com",
      withEmailConsent: true,
      doNotContact: true,
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "email",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    const jobRow = await prisma.followUpJob.findUniqueOrThrow({ where: { id: job.id } });
    const result = await executeEmailFollowUpGate({
      job: jobRow,
      now: new Date("2026-06-10T12:00:00.000Z"),
    });
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });
    const messages = await prisma.outboundMessage.findMany({ where: { sessionId: session.id } });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/do-not-contact/i);
    expect(updatedJob?.status).toBe("pending");
    expect(messages).toHaveLength(0);
  });

  it("does not send rejected SMS and marks the follow-up failed", async () => {
    mockSession = { repSlug: "benjamin-smokovich", displayName: "Benjamin Smokovich" };

    const session = await createLeadSession({
      phone: "+15555550999",
      withSmsConsent: true,
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "sms",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    await runGateForJob(job.id);
    const message = await prisma.outboundMessage.findFirstOrThrow({ where: { followUpJobId: job.id } });
    const approval = await prisma.hermesApproval.findFirstOrThrow({
      where: { actionId: message.hermesActionId! },
    });

    const rejectResponse = await POST_REJECT(
      new Request("http://localhost/api/hermes/approvals/x/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Not approved for SMS test" }),
      }),
      { params: Promise.resolve({ id: approval.id }) },
    );

    expect(rejectResponse.status).toBe(200);

    const updatedMessage = await prisma.outboundMessage.findUnique({ where: { id: message.id } });
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });

    expect(updatedMessage?.status).toBe("rejected");
    expect(updatedJob?.status).toBe("failed");
    expect(updatedMessage?.sentAt).toBeNull();
    expect(outboundDelivery.deliverSmsMessage).not.toHaveBeenCalled();
  });

  it("approves SMS draft without calling a provider", async () => {
    const session = await createLeadSession({
      phone: "+15555550777",
      withSmsConsent: true,
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId: session.id,
        channel: "sms",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    await runGateForJob(job.id);
    const message = await prisma.outboundMessage.findFirstOrThrow({ where: { followUpJobId: job.id } });
    const approval = await prisma.hermesApproval.findFirstOrThrow({
      where: { actionId: message.hermesActionId! },
    });

    const approveResponse = await POST_APPROVE(
      new Request("http://localhost/api/hermes/approvals/x/approve", { method: "POST" }),
      { params: Promise.resolve({ id: approval.id }) },
    );

    expect(approveResponse.status).toBe(200);

    const updatedMessage = await prisma.outboundMessage.findUnique({ where: { id: message.id } });
    const updatedJob = await prisma.followUpJob.findUnique({ where: { id: job.id } });

    expect(updatedMessage?.status).toBe("approved");
    expect(updatedMessage?.sentAt).toBeNull();
    expect(updatedMessage?.providerRef).toBeNull();
    expect(updatedJob?.status).toBe("sent");
    expect(outboundDelivery.deliverSmsMessage).not.toHaveBeenCalled();
  });
});
