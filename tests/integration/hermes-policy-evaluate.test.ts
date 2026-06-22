/** @vitest-environment node */
import "./load-env";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/hermes/policy/evaluate/route";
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

describe.skipIf(!hasDatabase)("POST /api/hermes/policy/evaluate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns approval_required for sms.send", async () => {
    const response = await POST(
      new Request("http://localhost/api/hermes/policy/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "sms.send",
          context: { mode: "execute", leadHasConsent: true },
        }),
      }),
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      evaluation: { decision: string; requiresApproval: boolean };
    };

    expect(json.evaluation.decision).toBe("approval_required");
    expect(json.evaluation.requiresApproval).toBe(true);
  });

  it("returns blocked for genealogy.modify_placement", async () => {
    const response = await POST(
      new Request("http://localhost/api/hermes/policy/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKey: "genealogy.modify_placement",
          context: { mode: "execute" },
        }),
      }),
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      evaluation: { decision: string; blockedReason: string | null };
    };

    expect(json.evaluation.decision).toBe("blocked");
    expect(json.evaluation.blockedReason).toMatch(/genealogy|forbidden/i);
  });
});
