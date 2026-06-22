/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/hermes/actions/route";
import { GET as GET_DASHBOARD_PANEL } from "@/app/api/dashboard/panels/route";
import { env } from "@/lib/env";
import { prisma } from "@/lib/db";
import { getHermesApprovals, getRecentHermesActions } from "@/lib/dashboard/panels";
import { ensureHermesAuthorization } from "@/lib/hermes/authorization";
import { DEFAULT_SPONSOR_SLUG } from "../../prisma/seed";

const hasDatabase = Boolean(env.databaseUrl);

const mockSession = {
  repSlug: DEFAULT_SPONSOR_SLUG,
  displayName: "Benjamin Smokovich",
};

vi.mock("@/lib/dashboard-auth", () => ({
  getDashboardSession: vi.fn(async () => mockSession),
  getDashboardSessionForApiRequest: vi.fn(async () => mockSession),
  getDashboardSessionFromBearerHeaders: vi.fn(async () => null),
}));

describe.skipIf(!hasDatabase)("POST /api/hermes/actions", () => {
  let ownerUserId = "";
  const createdActionIds: string[] = [];

  beforeAll(async () => {
    const owner = await prisma.user.findFirst({
      where: { profile: { slug: DEFAULT_SPONSOR_SLUG } },
      select: { id: true },
    });

    if (!owner) throw new Error("Seed owner missing");
    ownerUserId = owner.id;
    await ensureHermesAuthorization(ownerUserId);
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

  it("rejects unknown action types", async () => {
    const response = await POST(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actionKey: "unknown.action" }),
      }),
    );

    expect(response.status).toBe(400);
  });

  it("executes allowed draft actions", async () => {
    const response = await POST(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "content.draft",
          context: { mode: "draft" },
          summary: "Draft welcome follow-up",
          payload: { draftText: "Hi there — thanks for your interest." },
        }),
      }),
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      action: { id: string; status: string; actionType: string; approvalId: string | null };
      evaluation: { decision: string };
    };

    expect(json.evaluation.decision).toBe("allowed");
    expect(json.action.status).toBe("executed");
    expect(json.action.actionType).toBe("content.draft");
    expect(json.action.approvalId).toBeNull();

    createdActionIds.push(json.action.id);
  });

  it("queues approval-required actions", async () => {
    const response = await POST(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "sms.send",
          context: { mode: "execute", leadHasConsent: true },
          summary: "Send SMS follow-up",
          payload: { message: "Thanks for connecting." },
        }),
      }),
    );

    expect(response.status).toBe(202);

    const json = (await response.json()) as {
      action: { id: string; status: string; approvalId: string | null };
      evaluation: { decision: string; requiresApproval: boolean };
    };

    expect(json.evaluation.decision).toBe("approval_required");
    expect(json.evaluation.requiresApproval).toBe(true);
    expect(json.action.status).toBe("approval_required");
    expect(json.action.approvalId).toBeTruthy();

    createdActionIds.push(json.action.id);

    const panelResponse = await GET_DASHBOARD_PANEL(
      new Request("http://localhost/api/dashboard/panels?panel=approvals"),
    );
    expect(panelResponse.status).toBe(200);

    const panelJson = (await panelResponse.json()) as {
      items: Array<{ actionId: string; actionType: string; status: string }>;
    };
    expect(
      panelJson.items.some(
        (item) =>
          item.actionId === json.action.id &&
          item.actionType === "sms.send" &&
          item.status === "pending",
      ),
    ).toBe(true);
  });

  it("blocks forbidden actions without creating approvals", async () => {
    const response = await POST(
      new Request("http://localhost/api/hermes/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "genealogy.modify_placement",
          context: { mode: "execute" },
          summary: "Move rep in tree",
        }),
      }),
    );

    expect(response.status).toBe(403);

    const json = (await response.json()) as {
      action: { id: string; status: string; approvalId: string | null };
      evaluation: { decision: string };
    };

    expect(json.evaluation.decision).toBe("blocked");
    expect(json.action.status).toBe("blocked");
    expect(json.action.approvalId).toBeNull();

    createdActionIds.push(json.action.id);
  });

  it("lists submitted actions for the owner", async () => {
    const response = await GET(new Request("http://localhost/api/hermes/actions?limit=5"));

    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      items: Array<{ actionType: string; payload: Record<string, unknown> }>;
    };

    expect(json.items.length).toBeGreaterThan(0);
    expect(json.items[0]?.payload.ownerUserId).toBe(ownerUserId);
  });

  it("defaults invalid list limits and keeps dashboard panels owner-scoped", async () => {
    const otherAction = await prisma.hermesAction.create({
      data: {
        actionType: "sms.send",
        status: "approval_required",
        requestedBy: "Other Owner",
        payload: {
          ownerUserId: "other-owner-id",
          summary: "Should stay hidden from Benjamin",
        },
      },
    });
    createdActionIds.push(otherAction.id);
    await prisma.hermesApproval.create({
      data: {
        actionId: otherAction.id,
        status: "pending",
      },
    });

    const response = await GET(new Request("http://localhost/api/hermes/actions?limit=not-a-number"));
    expect(response.status).toBe(200);

    const actions = await getRecentHermesActions(ownerUserId);
    const approvals = await getHermesApprovals(ownerUserId);

    expect(actions.some((action) => action.id === otherAction.id)).toBe(false);
    expect(approvals.some((approval) => approval.actionId === otherAction.id)).toBe(false);
  });
});
