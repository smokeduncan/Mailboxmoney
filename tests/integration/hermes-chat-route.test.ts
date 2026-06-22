/** @vitest-environment node */
import "./load-env";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/hermes/chat/route";
import { prisma } from "@/lib/db";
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

vi.mock("@/lib/hermes/authorization", () => ({
  getHermesAuthorizationForRep: vi.fn(async () => ({
    canManage: true,
    manifest: {
      id: "manifest-test",
      ownerUserId: "owner-test",
      ownerName: "Benjamin Smokovich",
      allowedActions: {
        "content.draft": "draft",
      },
      limits: {
        maxDailyOutboundMessages: 0,
        maxDailyAiCalls: 0,
        maxDailyAdSpendUsd: 0,
        maxBulkOutreachRecipients: 0,
      },
      complianceSettings: {
        requireLeadConsent: true,
        blockUnsupportedClaims: true,
        blockGenealogyChanges: true,
        draftOnlyWhenUncertain: true,
      },
      integrationPermissions: {
        nas: {
          enabled: false,
          level: "observe",
        },
      },
      revokedAt: null,
      revokedBy: null,
      revocationReason: null,
      isRevoked: false,
      executionEnabled: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  })),
}));

vi.mock("@/lib/hermes/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/hermes/client")>();
  return {
    ...actual,
    checkHermesHealth: vi.fn(async () => true),
    startHermesRun: vi.fn(async () => ({
      runId: "run_test_123",
      sessionId: "rankhackers-benjamin-smokovich",
    })),
    streamHermesRunEvents: vi.fn(async function* () {
      yield { event: "message.delta", delta: "Hello " };
      yield { event: "message.delta", delta: "from Hermes" };
      yield { event: "run.completed", output: "Hello from Hermes" };
    }),
  };
});

describe.skipIf(!hasDatabase)("POST /api/hermes/chat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await prisma.hermesAuditLog.deleteMany({
      where: { ownerUserId: "owner-test" },
    });
  });

  it("returns 401 without a dashboard session", async () => {
    const { getDashboardSessionForApiRequest } = await import("@/lib/dashboard-auth");
    vi.mocked(getDashboardSessionForApiRequest).mockResolvedValueOnce(null);

    const response = await POST(
      new Request("http://localhost/api/hermes/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "hello" }),
      }),
    );

    expect(response.status).toBe(401);
  });

  it("streams assistant tokens for authenticated dashboard users", async () => {
    const response = await POST(
      new Request("http://localhost/api/hermes/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Summarize my CRM pipeline", stream: true }),
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");

    const body = await response.text();
    expect(body).toContain('"type":"token"');
    expect(body).toContain('"value":"Hello "');
    expect(body).toContain('"type":"complete"');
    expect(body).toContain("Hello from Hermes");
  });

  it("returns JSON for non-streaming requests", async () => {
    const response = await POST(
      new Request("http://localhost/api/hermes/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "What should I do next?",
          stream: false,
        }),
      }),
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      runId: string;
      sessionId: string;
      message: string;
    };

    expect(json.runId).toBe("run_test_123");
    expect(json.message).toBe("Hello from Hermes");

    const auditEvents = await prisma.hermesAuditLog.findMany({
      where: { ownerUserId: "owner-test" },
      orderBy: { createdAt: "asc" },
      select: { eventType: true, detail: true },
    });

    expect(auditEvents.map((event) => event.eventType)).toEqual([
      "chat.user_message",
      "chat.assistant_message",
    ]);
    expect(auditEvents[0]?.detail).toMatchObject({
      repSlug: "benjamin-smokovich",
      summary: "What should I do next?",
    });
  });

  it("logs chat.error when the Hermes gateway is unreachable", async () => {
    const { checkHermesHealth } = await import("@/lib/hermes/client");
    vi.mocked(checkHermesHealth).mockResolvedValueOnce(false);

    const response = await POST(
      new Request("http://localhost/api/hermes/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Can Hermes help me follow up?",
          stream: false,
        }),
      }),
    );

    expect(response.status).toBe(503);

    const auditEvents = await prisma.hermesAuditLog.findMany({
      where: { ownerUserId: "owner-test" },
      orderBy: { createdAt: "asc" },
      select: { eventType: true, detail: true },
    });

    expect(auditEvents.map((event) => event.eventType)).toEqual([
      "chat.user_message",
      "chat.error",
    ]);
    expect(auditEvents[1]?.detail).toMatchObject({
      repSlug: "benjamin-smokovich",
      summary: "Hermes gateway is unreachable. Start it with npm run hermes:gateway",
    });
  });
});
