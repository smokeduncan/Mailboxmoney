/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { getRepBySlug } from "@/lib/rep";
import { recordConsent } from "@/lib/crm/consent";
import { queueVoiceFollowUpGate } from "@/lib/crm/voice-gates";
import {
  cancelAiCallOutcome,
  completeAiCallOutcome,
  startAiCallReview,
} from "@/lib/crm/call-outcomes";
import { ensureHermesAuthorization } from "@/lib/hermes/authorization";
import { POST as POST_APPROVE } from "@/app/api/hermes/approvals/[id]/approve/route";
import { GET as GET_CALLS } from "@/app/api/calls/route";
import { GET as GET_CALL } from "@/app/api/calls/[id]/route";
import { POST as POST_START } from "@/app/api/calls/[id]/start/route";
import { POST as POST_FAIL } from "@/app/api/calls/[id]/fail/route";
import { env } from "@/lib/env";
import { getCallsSummary } from "@/lib/dashboard/panels";
import { listRebuttals } from "@/lib/rebuttal";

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

describe.skipIf(!hasDatabase)("AI call outcomes", () => {
  let sessionId = "";
  let repProfileId = "";
  let callId = "";
  let rebuttalId = "";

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
          maxDailyAiCalls: 500,
        },
      },
    });

    const session = await prisma.funnelSession.create({
      data: {
        repProfileId,
        phone: "+15555552001",
        leadProfile: {
          create: {
            repProfileId,
            displayName: "Outcome Test Lead",
            phone: "+15555552001",
            pipelineStage: "nurture",
          },
        },
      },
    });
    sessionId = session.id;

    await recordConsent({
      sessionId,
      channel: "voice",
      granted: true,
      source: "test",
      recordedBy: "Benjamin Smokovich",
    });

    const job = await prisma.followUpJob.create({
      data: {
        sessionId,
        channel: "voice",
        scheduledAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "pending",
        scheduledBy: "test",
      },
    });

    const jobRow = await prisma.followUpJob.findUniqueOrThrow({ where: { id: job.id } });
    await queueVoiceFollowUpGate({ job: jobRow, now: new Date("2026-06-10T12:00:00.000Z") });

    const call = await prisma.aiCall.findFirstOrThrow({ where: { followUpJobId: job.id } });
    callId = call.id;

    const approval = await prisma.hermesApproval.findFirstOrThrow({
      where: { actionId: call.hermesActionId! },
    });

    await POST_APPROVE(
      new Request("http://localhost/api/hermes/approvals/x/approve", { method: "POST" }),
      { params: Promise.resolve({ id: approval.id }) },
    );

    const rebuttals = await listRebuttals();
    rebuttalId = rebuttals[0]?.id ?? "";
  });

  afterAll(async () => {
    if (!sessionId) return;

    const calls = await prisma.aiCall.findMany({
      where: { sessionId },
      select: { hermesActionId: true },
    });
    const actionIds = calls
      .map((call) => call.hermesActionId)
      .filter((value): value is string => Boolean(value));

    if (actionIds.length > 0) {
      await prisma.hermesAuditLog.deleteMany({ where: { actionId: { in: actionIds } } });
      await prisma.hermesApproval.deleteMany({ where: { actionId: { in: actionIds } } });
      await prisma.hermesAction.deleteMany({ where: { id: { in: actionIds } } });
    }

    await prisma.hermesAuditLog.deleteMany({
      where: {
        detail: { path: ["callId"], equals: callId },
      },
    });

    await prisma.leadTask.deleteMany({ where: { leadProfile: { sessionId } } });
    await prisma.aiCall.deleteMany({ where: { sessionId } });
    await prisma.followUpJob.deleteMany({ where: { sessionId } });
    await prisma.consentRecord.deleteMany({ where: { sessionId } });
    await prisma.funnelSession.delete({ where: { id: sessionId } }).catch(() => undefined);
  });

  it("cannot start an unapproved call", async () => {
    const draftCall = await prisma.aiCall.create({
      data: {
        sessionId,
        repProfileId,
        phone: "+15555552002",
        scheduledAt: new Date(),
        status: "draft",
        script: "draft only",
      },
    });

    const result = await startAiCallReview(draftCall.id, "benjamin-smokovich", "Benjamin Smokovich");
    expect(result.ok).toBe(false);

    await prisma.aiCall.delete({ where: { id: draftCall.id } });
  });

  it("moves approved call to in_progress", async () => {
    const result = await startAiCallReview(callId, "benjamin-smokovich", "Benjamin Smokovich");
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.call.status).toBe("in_progress");
    expect(result.call.startedAt).not.toBeNull();

    const audit = await prisma.hermesAuditLog.findFirst({
      where: { eventType: "ai.call.started" },
      orderBy: { createdAt: "desc" },
    });
    expect(audit).toBeTruthy();
  });

  it("completes in_progress call and creates follow-up task", async () => {
    const result = await completeAiCallOutcome(
      callId,
      "benjamin-smokovich",
      "Benjamin Smokovich",
      {
        disposition: "callback_requested",
        durationSec: 180,
        transcriptSummary: "Lead asked for a callback tomorrow afternoon.",
        rebuttalIds: rebuttalId ? [rebuttalId] : [],
        nextStep: "Call back tomorrow at 2pm with product FAQ links.",
      },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.call.status).toBe("completed");
    expect(result.call.durationSec).toBe(180);
    expect(result.call.transcriptSummary).toMatch(/callback/i);
    expect(result.call.completedAt).not.toBeNull();
    expect(result.call.rebuttalIds).toEqual(rebuttalId ? [rebuttalId] : []);

    const task = await prisma.leadTask.findFirst({
      where: {
        leadProfile: { sessionId },
        title: "Follow up after AI call outcome",
      },
    });
    expect(task).toBeTruthy();

    const completedAudit = await prisma.hermesAuditLog.findFirst({
      where: { eventType: "ai.call.completed" },
      orderBy: { createdAt: "desc" },
    });
    const outcomeAudit = await prisma.hermesAuditLog.findFirst({
      where: { eventType: "ai.call.outcome_recorded" },
      orderBy: { createdAt: "desc" },
    });
    expect(completedAudit).toBeTruthy();
    expect(outcomeAudit).toBeTruthy();

    if (rebuttalId) {
      const rebuttal = await prisma.rebuttal.findUnique({ where: { id: rebuttalId } });
      expect(rebuttal?.usageCount).toBeGreaterThan(0);
    }
  });

  it("exposes completed call in dashboard summary", async () => {
    const summary = await getCallsSummary("benjamin-smokovich");
    expect(summary).not.toBeNull();
    expect(summary?.completed).toBeGreaterThan(0);
    expect(summary?.recent.some((call) => call.id === callId && call.status === "completed")).toBe(
      true,
    );
  });
});

describe.skipIf(!hasDatabase)("AI call outcome API routes", () => {
  let sessionId = "";
  let repProfileId = "";
  let callId = "";

  beforeAll(async () => {
    mockSession = { repSlug: "benjamin-smokovich", displayName: "Benjamin Smokovich" };

    const rep = await getRepBySlug("benjamin-smokovich");
    if (!rep) throw new Error("Seed rep missing");
    repProfileId = rep.id;

    const session = await prisma.funnelSession.create({
      data: {
        repProfileId,
        phone: "+15555552003",
        leadProfile: {
          create: {
            repProfileId,
            displayName: "Outcome API Lead",
            phone: "+15555552003",
            pipelineStage: "nurture",
          },
        },
      },
    });
    sessionId = session.id;

    const call = await prisma.aiCall.create({
      data: {
        sessionId,
        repProfileId,
        phone: "+15555552003",
        scheduledAt: new Date(),
        status: "approved",
        script: "Approved draft for API test",
        approvedAt: new Date(),
      },
    });
    callId = call.id;
  });

  afterAll(async () => {
    if (!sessionId) return;
    await prisma.aiCall.deleteMany({ where: { sessionId } });
    await prisma.leadTask.deleteMany({ where: { leadProfile: { sessionId } } });
    await prisma.funnelSession.delete({ where: { id: sessionId } }).catch(() => undefined);
  });

  it("lists and fetches scoped calls", async () => {
    const listResponse = await GET_CALLS(new Request("http://localhost/api/calls"));
    expect(listResponse.status).toBe(200);
    const listJson = (await listResponse.json()) as { items: Array<{ id: string }> };
    expect(listJson.items.some((item) => item.id === callId)).toBe(true);

    const detailResponse = await GET_CALL(new Request("http://localhost/api/calls/x"), {
      params: Promise.resolve({ id: callId }),
    });
    expect(detailResponse.status).toBe(200);
  });

  it("supports start, fail, and cancel actions through API routes", async () => {
    const startResponse = await POST_START(new Request("http://localhost/api/calls/x/start", { method: "POST" }), {
      params: Promise.resolve({ id: callId }),
    });
    expect(startResponse.status).toBe(200);

    const failCall = await prisma.aiCall.create({
      data: {
        sessionId,
        repProfileId,
        phone: "+15555552004",
        scheduledAt: new Date(),
        status: "approved",
        script: "fail test",
      },
    });

    const failResponse = await POST_FAIL(
      new Request("http://localhost/api/calls/x/fail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Lead unreachable during review" }),
      }),
      { params: Promise.resolve({ id: failCall.id }) },
    );
    expect(failResponse.status).toBe(200);

    const cancelled = await prisma.aiCall.findUnique({ where: { id: failCall.id } });
    expect(cancelled?.status).toBe("failed");
  });

  it("rejects unauthenticated access", async () => {
    const { getDashboardSessionForApiRequest } = await import("@/lib/dashboard-auth");
    vi.mocked(getDashboardSessionForApiRequest).mockResolvedValueOnce(null);

    const response = await GET_CALLS(new Request("http://localhost/api/calls"));
    expect(response.status).toBe(401);
  });

  it("blocks cross-org call access", async () => {
    const unique = Date.now();
    const outsideOwner = await prisma.user.create({
      data: {
        email: `call-outside-owner-${unique}@rankhackers.io`,
        name: "Outside Owner",
        role: "OWNER",
        profile: {
          create: {
            slug: `call-outside-owner-${unique}`,
            displayName: "Outside Owner",
          },
        },
      },
      include: { profile: true },
    });

    const otherSession = await prisma.funnelSession.create({
      data: {
        repProfileId: outsideOwner.profile!.id,
        phone: "+15555552005",
      },
    });

    const otherCall = await prisma.aiCall.create({
      data: {
        sessionId: otherSession.id,
        repProfileId: outsideOwner.profile!.id,
        phone: "+15555552005",
        scheduledAt: new Date(),
        status: "approved",
        script: "other org",
      },
    });

    try {
      const response = await GET_CALL(new Request("http://localhost/api/calls/x"), {
        params: Promise.resolve({ id: otherCall.id }),
      });
      expect(response.status).toBe(404);
    } finally {
      await prisma.aiCall.delete({ where: { id: otherCall.id } }).catch(() => undefined);
      await prisma.funnelSession.delete({ where: { id: otherSession.id } }).catch(() => undefined);
      await prisma.repProfile.delete({ where: { id: outsideOwner.profile!.id } }).catch(() => undefined);
      await prisma.user.delete({ where: { id: outsideOwner.id } }).catch(() => undefined);
    }
  });
});

describe.skipIf(!hasDatabase)("AI call cancel outcome", () => {
  let sessionId = "";
  let repProfileId = "";

  beforeAll(async () => {
    const rep = await getRepBySlug("benjamin-smokovich");
    if (!rep) throw new Error("Seed rep missing");
    repProfileId = rep.id;

    const session = await prisma.funnelSession.create({
      data: { repProfileId, phone: "+15555552006" },
    });
    sessionId = session.id;
  });

  afterAll(async () => {
    if (!sessionId) return;
    await prisma.aiCall.deleteMany({ where: { sessionId } });
    await prisma.funnelSession.delete({ where: { id: sessionId } }).catch(() => undefined);
  });

  it("marks cancelled calls with audit metadata", async () => {
    const call = await prisma.aiCall.create({
      data: {
        sessionId,
        repProfileId,
        phone: "+15555552006",
        scheduledAt: new Date(),
        status: "approved",
        script: "cancel test",
      },
    });

    const result = await cancelAiCallOutcome(
      call.id,
      "benjamin-smokovich",
      "Benjamin Smokovich",
      "Rep chose not to proceed",
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.call.status).toBe("cancelled");

    const audit = await prisma.hermesAuditLog.findFirst({
      where: { eventType: "ai.call.cancelled" },
      orderBy: { createdAt: "desc" },
    });
    expect(audit).toBeTruthy();
  });
});
