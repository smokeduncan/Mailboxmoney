/** @vitest-environment node */
import "./load-env";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as POST_POLICY } from "@/app/api/hermes/policy/evaluate/route";
import { POST as POST_ACTION } from "@/app/api/hermes/actions/route";
import { POST as POST_APPROVE } from "@/app/api/hermes/approvals/[id]/approve/route";
import { POST as POST_REJECT } from "@/app/api/hermes/approvals/[id]/reject/route";
import { GET as GET_AUDIT } from "@/app/api/hermes/audit/route";
import { PUT as PUT_AUTHORIZATION } from "@/app/api/hermes/authorization/route";
import { env } from "@/lib/env";
import { prisma } from "@/lib/db";
import { ensureHermesAuthorization } from "@/lib/hermes/authorization";
import { DEFAULT_SPONSOR_SLUG } from "../../prisma/seed";

const hasDatabase = Boolean(env.databaseUrl);

let mockSession = {
  repSlug: DEFAULT_SPONSOR_SLUG,
  displayName: "Benjamin Smokovich",
};

vi.mock("@/lib/dashboard-auth", () => ({
  getDashboardSession: vi.fn(async () => mockSession),
  getDashboardSessionForApiRequest: vi.fn(async () => mockSession),
  getDashboardSessionFromBearerHeaders: vi.fn(async () => null),
}));

describe.skipIf(!hasDatabase)("Hermes audit log", () => {
  let ownerUserId = "";
  const createdActionIds: string[] = [];
  const createdAuditIds: string[] = [];

  beforeAll(async () => {
    const owner = await prisma.user.findFirst({
      where: { profile: { slug: DEFAULT_SPONSOR_SLUG } },
      select: { id: true },
    });

    if (!owner) throw new Error("Seed owner missing");
    ownerUserId = owner.id;
    await ensureHermesAuthorization(ownerUserId);
  });

  afterEach(() => {
    mockSession = { repSlug: DEFAULT_SPONSOR_SLUG, displayName: "Benjamin Smokovich" };
  });

  afterAll(async () => {
    if (createdAuditIds.length > 0) {
      await prisma.hermesAuditLog.deleteMany({
        where: { id: { in: createdAuditIds } },
      });
    }

    if (createdActionIds.length > 0) {
      await prisma.hermesApproval.deleteMany({
        where: { actionId: { in: createdActionIds } },
      });
      await prisma.hermesAuditLog.deleteMany({
        where: { actionId: { in: createdActionIds } },
      });
      await prisma.hermesAction.deleteMany({
        where: { id: { in: createdActionIds } },
      });
    }
  });

  async function trackAuditForAction(actionId: string) {
    const rows = await prisma.hermesAuditLog.findMany({
      where: { actionId },
      select: { id: true },
    });
    createdAuditIds.push(...rows.map((row) => row.id));
  }

  async function trackOwnerAuditEvents(eventTypes: string[]) {
    const rows = await prisma.hermesAuditLog.findMany({
      where: {
        ownerUserId,
        eventType: { in: eventTypes },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true },
    });
    createdAuditIds.push(...rows.map((row) => row.id));
  }

  it("writes policy.decision from POST /api/hermes/policy/evaluate", async () => {
    const response = await POST_POLICY(
      new Request("http://localhost/api/hermes/policy/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "content.draft",
          context: { mode: "draft" },
        }),
      }),
    );

    expect(response.status).toBe(200);
    await trackOwnerAuditEvents(["policy.decision"]);

    const audit = await prisma.hermesAuditLog.findFirst({
      where: {
        ownerUserId,
        eventType: "policy.decision",
      },
      orderBy: { createdAt: "desc" },
    });

    expect(audit).toBeTruthy();
    if (audit) createdAuditIds.push(audit.id);
    expect(audit?.actor).toBe("Benjamin Smokovich");
  });

  it("writes policy, submitted, and executed events for content.draft", async () => {
    const response = await POST_ACTION(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "content.draft",
          context: { mode: "draft" },
          summary: "Audit draft action",
        }),
      }),
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as { action: { id: string } };
    createdActionIds.push(json.action.id);
    await trackAuditForAction(json.action.id);

    const events = await prisma.hermesAuditLog.findMany({
      where: { actionId: json.action.id },
      orderBy: { createdAt: "asc" },
    });

    const eventTypes = events.map((event) => event.eventType);
    expect(eventTypes).toHaveLength(3);
    expect(eventTypes).toEqual(expect.arrayContaining([
      "policy.decision",
      "action.submitted",
      "action.executed",
    ]));
  });

  it("writes approval events for sms.send", async () => {
    const response = await POST_ACTION(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "sms.send",
          context: { mode: "execute", leadHasConsent: true },
          summary: "Audit SMS action",
        }),
      }),
    );

    expect(response.status).toBe(202);

    const json = (await response.json()) as { action: { id: string } };
    createdActionIds.push(json.action.id);
    await trackAuditForAction(json.action.id);

    const events = await prisma.hermesAuditLog.findMany({
      where: { actionId: json.action.id },
      orderBy: { createdAt: "asc" },
    });

    const eventTypes = events.map((event) => event.eventType);
    expect(eventTypes).toHaveLength(3);
    expect(eventTypes).toEqual(expect.arrayContaining([
      "policy.decision",
      "action.submitted",
      "approval.created",
    ]));
  });

  it("writes blocked events for forbidden genealogy actions", async () => {
    const response = await POST_ACTION(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "genealogy.modify_placement",
          context: { mode: "execute" },
          summary: "Should be blocked",
        }),
      }),
    );

    expect(response.status).toBe(403);

    const json = (await response.json()) as { action: { id: string } };
    createdActionIds.push(json.action.id);
    await trackAuditForAction(json.action.id);

    const events = await prisma.hermesAuditLog.findMany({
      where: { actionId: json.action.id },
      orderBy: { createdAt: "asc" },
    });

    const eventTypes = events.map((event) => event.eventType);
    expect(eventTypes).toHaveLength(3);
    expect(eventTypes).toEqual(expect.arrayContaining([
      "policy.decision",
      "action.submitted",
      "action.blocked",
    ]));
    expect(events.some((event) => event.eventType === "approval.created")).toBe(false);
  });

  it("writes approval.approved on owner approval", async () => {
    const createResponse = await POST_ACTION(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "sms.send",
          context: { mode: "execute", leadHasConsent: true },
          summary: "Approve audit test",
        }),
      }),
    );

    const createJson = (await createResponse.json()) as {
      action: { id: string; approvalId: string | null };
    };
    createdActionIds.push(createJson.action.id);

    const approvalId = createJson.action.approvalId;
    expect(approvalId).toBeTruthy();

    const approveResponse = await POST_APPROVE(
      new Request("http://localhost/api/hermes/approvals/x/approve", { method: "POST" }),
      { params: Promise.resolve({ id: approvalId! }) },
    );

    expect(approveResponse.status).toBe(200);
    await trackAuditForAction(createJson.action.id);

    const approvedEvent = await prisma.hermesAuditLog.findFirst({
      where: {
        actionId: createJson.action.id,
        eventType: "approval.approved",
      },
    });

    expect(approvedEvent).toBeTruthy();
  });

  it("writes approval.rejected with reason metadata", async () => {
    const createResponse = await POST_ACTION(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "call.ai_outbound",
          context: { mode: "execute", leadHasConsent: true },
          summary: "Reject audit test",
        }),
      }),
    );

    const createJson = (await createResponse.json()) as {
      action: { id: string; approvalId: string | null };
    };
    createdActionIds.push(createJson.action.id);

    const rejectResponse = await POST_REJECT(
      new Request("http://localhost/api/hermes/approvals/x/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Not approved for audit test" }),
      }),
      { params: Promise.resolve({ id: createJson.action.approvalId! }) },
    );

    expect(rejectResponse.status).toBe(200);
    await trackAuditForAction(createJson.action.id);

    const rejectedEvent = await prisma.hermesAuditLog.findFirst({
      where: {
        actionId: createJson.action.id,
        eventType: "approval.rejected",
      },
    });

    expect(rejectedEvent).toBeTruthy();
    const detail = rejectedEvent?.detail as Record<string, unknown>;
    expect(detail.rejectionReason).toBe("Not approved for audit test");
  });

  it("returns owner-scoped audit events only", async () => {
    const response = await GET_AUDIT(new Request("http://localhost/api/hermes/audit"));
    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      items: Array<{ ownerUserId: string }>;
    };

    expect(json.items.every((item) => item.ownerUserId === ownerUserId)).toBe(true);
  });

  it("does not return another org owner's audit events", async () => {
    const otherOwner = await prisma.user.create({
      data: {
        email: `audit-other-owner-${Date.now()}@rankhackers.io`,
        name: "Other Owner",
        role: "OWNER",
        profile: {
          create: {
            slug: `audit-other-${Date.now()}`,
            displayName: "Other Owner",
          },
        },
      },
      include: { profile: true },
    });

    await ensureHermesAuthorization(otherOwner.id);

    const otherAudit = await prisma.hermesAuditLog.create({
      data: {
        ownerUserId: otherOwner.id,
        actor: "Other Owner",
        eventType: "policy.decision",
        detail: { ownerUserId: otherOwner.id, summary: "Other org event" },
      },
    });

    const response = await GET_AUDIT(new Request("http://localhost/api/hermes/audit"));
    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      items: Array<{ ownerUserId: string; id: string }>;
    };

    expect(json.items.some((item) => item.id === otherAudit.id)).toBe(false);
    expect(json.items.every((item) => item.ownerUserId === ownerUserId)).toBe(true);

    await prisma.hermesAuditLog.delete({ where: { id: otherAudit.id } });
    await prisma.hermesAuthorization.deleteMany({ where: { ownerUserId: otherOwner.id } });
    await prisma.repProfile.delete({ where: { userId: otherOwner.id } });
    await prisma.user.delete({ where: { id: otherOwner.id } });
  });

  it("writes authorization.revoked and blocked submissions after revocation", async () => {
    const unique = Date.now();
    const tempOwner = await prisma.user.create({
      data: {
        email: `audit-revocation-owner-${unique}@rankhackers.io`,
        name: "Audit Revocation Owner",
        role: "OWNER",
        profile: {
          create: {
            slug: `audit-revocation-owner-${unique}`,
            displayName: "Audit Revocation Owner",
          },
        },
      },
      include: { profile: true },
    });
    await ensureHermesAuthorization(tempOwner.id);
    mockSession = {
      repSlug: tempOwner.profile!.slug,
      displayName: "Audit Revocation Owner",
    };

    const revokeResponse = await PUT_AUTHORIZATION(
      new Request("http://localhost/api/hermes/authorization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          revoked: true,
          revocationReason: "Audit revocation test",
        }),
      }),
    );

    expect(revokeResponse.status).toBe(200);

    const revokedEvent = await prisma.hermesAuditLog.findFirst({
      where: {
        ownerUserId: tempOwner.id,
        eventType: "authorization.revoked",
      },
      orderBy: { createdAt: "desc" },
    });

    expect(revokedEvent).toBeTruthy();

    const blockedResponse = await POST_ACTION(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "content.draft",
          context: { mode: "draft" },
          summary: "Blocked after revocation",
        }),
      }),
    );

    expect(blockedResponse.status).toBe(403);

    const blockedJson = (await blockedResponse.json()) as { action: { id: string } };
    createdActionIds.push(blockedJson.action.id);
    await trackAuditForAction(blockedJson.action.id);

    const blockedEvent = await prisma.hermesAuditLog.findFirst({
      where: {
        actionId: blockedJson.action.id,
        eventType: "action.blocked",
      },
    });

    expect(blockedEvent).toBeTruthy();

    await PUT_AUTHORIZATION(
      new Request("http://localhost/api/hermes/authorization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revoked: false }),
      }),
    );
    const restoredRows = await prisma.hermesAuditLog.findMany({
      where: {
        ownerUserId: tempOwner.id,
        eventType: { in: ["authorization.revoked", "authorization.restored"] },
      },
      select: { id: true },
    });
    createdAuditIds.push(...restoredRows.map((row) => row.id));

    await prisma.hermesAuditLog.deleteMany({ where: { ownerUserId: tempOwner.id } });
    await prisma.hermesAuthorization.deleteMany({ where: { ownerUserId: tempOwner.id } });
    await prisma.repProfile.delete({ where: { userId: tempOwner.id } });
    await prisma.user.delete({ where: { id: tempOwner.id } });
  });
});
