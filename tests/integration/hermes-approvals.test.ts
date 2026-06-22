/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as POST_ACTION } from "@/app/api/hermes/actions/route";
import { GET as GET_APPROVALS } from "@/app/api/hermes/approvals/route";
import { POST as POST_APPROVE } from "@/app/api/hermes/approvals/[id]/approve/route";
import { POST as POST_REJECT } from "@/app/api/hermes/approvals/[id]/reject/route";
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

describe.skipIf(!hasDatabase)("Hermes approval queue", () => {
  const createdActionIds: string[] = [];
  let pendingApprovalId = "";

  beforeAll(async () => {
    const owner = await prisma.user.findFirst({
      where: { profile: { slug: DEFAULT_SPONSOR_SLUG } },
      select: { id: true },
    });

    if (!owner) throw new Error("Seed owner missing");
    await ensureHermesAuthorization(owner.id);
  });

  afterAll(async () => {
    if (createdActionIds.length === 0) return;

    await prisma.hermesApproval.deleteMany({
      where: { actionId: { in: createdActionIds } },
    });
    await prisma.hermesAction.deleteMany({
      where: { id: { in: createdActionIds } },
    });
  });

  it("queues a pending approval for sensitive actions", async () => {
    const response = await POST_ACTION(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "sms.send",
          context: { mode: "execute", leadHasConsent: true },
          summary: "Approval queue integration test",
          payload: { message: "Hello from Hermes" },
        }),
      }),
    );

    expect(response.status).toBe(202);

    const json = (await response.json()) as {
      action: { id: string; approvalId: string | null };
    };

    createdActionIds.push(json.action.id);
    pendingApprovalId = json.action.approvalId ?? "";

    const listResponse = await GET_APPROVALS();
    expect(listResponse.status).toBe(200);

    const list = (await listResponse.json()) as {
      items: Array<{ id: string; summary: string | null }>;
    };

    expect(list.items.some((item) => item.id === pendingApprovalId)).toBe(true);
    expect(list.items.find((item) => item.id === pendingApprovalId)?.summary).toBe(
      "Approval queue integration test",
    );
  });

  it("rejects actions from non-owners", async () => {
    mockSession = { repSlug: "sofia-r", displayName: "Sofia R." };

    const response = await POST_APPROVE(
      new Request("http://localhost/api/hermes/approvals/x/approve", { method: "POST" }),
      { params: Promise.resolve({ id: pendingApprovalId }) },
    );

    expect(response.status).toBe(403);

    mockSession = { repSlug: DEFAULT_SPONSOR_SLUG, displayName: "Benjamin Smokovich" };
  });

  it("records rejection reason and marks the action failed", async () => {
    const rejectResponse = await POST_ACTION(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "call.ai_outbound",
          context: { mode: "execute", leadHasConsent: true },
          summary: "Reject me",
        }),
      }),
    );

    const rejectJson = (await rejectResponse.json()) as {
      action: { id: string; approvalId: string | null };
    };

    createdActionIds.push(rejectJson.action.id);

    const response = await POST_REJECT(
      new Request("http://localhost/api/hermes/approvals/x/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Not ready for AI calls yet" }),
      }),
      { params: Promise.resolve({ id: rejectJson.action.approvalId! }) },
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      approval: { status: string; decidedBy: string | null; notes: string | null; decidedAt: string | null };
      actionStatus: string;
    };

    expect(json.approval.status).toBe("rejected");
    expect(json.approval.decidedBy).toBe("Benjamin Smokovich");
    expect(json.approval.notes).toBe("Not ready for AI calls yet");
    expect(json.approval.decidedAt).toBeTruthy();
    expect(json.actionStatus).toBe("failed");

    const secondReject = await POST_REJECT(
      new Request("http://localhost/api/hermes/approvals/x/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Trying again" }),
      }),
      { params: Promise.resolve({ id: rejectJson.action.approvalId! }) },
    );

    expect(secondReject.status).toBe(404);
  });

  it("requires a rejection reason before rejecting", async () => {
    const actionResponse = await POST_ACTION(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "sms.send",
          context: { mode: "execute", leadHasConsent: true },
          summary: "Missing rejection reason test",
        }),
      }),
    );

    const actionJson = (await actionResponse.json()) as {
      action: { id: string; approvalId: string | null };
    };

    createdActionIds.push(actionJson.action.id);

    const response = await POST_REJECT(
      new Request("http://localhost/api/hermes/approvals/x/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "   " }),
      }),
      { params: Promise.resolve({ id: actionJson.action.approvalId! }) },
    );

    expect(response.status).toBe(400);
  });

  it("approves pending actions once and marks them executed", async () => {
    const response = await POST_APPROVE(
      new Request("http://localhost/api/hermes/approvals/x/approve", { method: "POST" }),
      { params: Promise.resolve({ id: pendingApprovalId }) },
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      approval: { status: string; decidedBy: string | null; decidedAt: string | null };
      actionStatus: string;
    };

    expect(json.approval.status).toBe("approved");
    expect(json.approval.decidedBy).toBe("Benjamin Smokovich");
    expect(json.approval.decidedAt).toBeTruthy();
    expect(json.actionStatus).toBe("executed");

    const action = await prisma.hermesAction.findUnique({
      where: { id: createdActionIds[0] },
      select: { status: true },
    });

    expect(action?.status).toBe("executed");

    const secondAttempt = await POST_APPROVE(
      new Request("http://localhost/api/hermes/approvals/x/approve", { method: "POST" }),
      { params: Promise.resolve({ id: pendingApprovalId }) },
    );

    expect(secondAttempt.status).toBe(404);
  });

  it("removes decided approvals from the pending queue", async () => {
    const listResponse = await GET_APPROVALS();
    expect(listResponse.status).toBe(200);

    const list = (await listResponse.json()) as {
      items: Array<{ id: string }>;
    };

    expect(list.items.some((item) => item.id === pendingApprovalId)).toBe(false);
  });

  it("does not create approval rows for blocked actions", async () => {
    const response = await POST_ACTION(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "genealogy.modify_placement",
          context: { mode: "execute" },
          summary: "Blocked actions are not approvable",
        }),
      }),
    );

    expect(response.status).toBe(403);

    const json = (await response.json()) as {
      action: { id: string; approvalId: string | null; status: string };
    };

    createdActionIds.push(json.action.id);

    expect(json.action.status).toBe("blocked");
    expect(json.action.approvalId).toBeNull();
  });
});
