/** @vitest-environment node */
import "./load-env";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as GET_NAS_HEALTH } from "@/app/api/integrations/nas/health/route";
import { GET as GET_NAS_CREDENTIALS } from "@/app/api/integrations/nas/credentials/route";
import { POST as POST_NAS_CONNECT } from "@/app/api/integrations/nas/connect/route";
import { GET as GET_DASHBOARD_PANEL } from "@/app/api/dashboard/panels/route";
import { env } from "@/lib/env";
import { getPersistedNasHealthSnapshot } from "@/lib/integrations/nas-connector";
import { prisma } from "@/lib/db";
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

const ORIGINAL_ENV = { ...process.env };

function restoreEnv() {
  process.env = { ...ORIGINAL_ENV };
}

function setReadyEnv() {
  process.env.NAS_API_BASE_URL = "https://api.partner.nas.io";
  process.env.NAS_API_TOKEN = "nas_integration_secret_token";
  process.env.NAS_COMMUNITY_ID = "community-1";
}

describe.skipIf(!hasDatabase)("Nas integration health API", () => {
  afterEach(() => {
    restoreEnv();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns not_connected without credentials", async () => {
    delete process.env.NAS_API_BASE_URL;
    delete process.env.NAS_API_TOKEN;
    delete process.env.NAS_COMMUNITY_ID;

    const response = await GET_NAS_HEALTH();
    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      provider: string;
      status: string;
      configured: boolean;
      missingFields: string[];
    };

    expect(json.provider).toBe("nas");
    expect(json.status).toBe("not_connected");
    expect(json.configured).toBe(false);
    expect(json.missingFields).toHaveLength(3);
    expect(json.missingFields).toEqual([
      "NAS_API_BASE_URL",
      "NAS_API_TOKEN",
      "NAS_COMMUNITY_ID",
    ]);
  });

  it("returns misconfigured for partial credentials", async () => {
    process.env.NAS_API_BASE_URL = "https://api.partner.nas.io";
    delete process.env.NAS_API_TOKEN;
    delete process.env.NAS_COMMUNITY_ID;

    const response = await GET_NAS_HEALTH();
    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      status: string;
      configuredFields: string[];
      missingFields: string[];
    };

    expect(json.status).toBe("misconfigured");
    expect(json.configuredFields).toEqual(["NAS_API_BASE_URL"]);
    expect(json.missingFields).toEqual(["NAS_API_TOKEN", "NAS_COMMUNITY_ID"]);
  });

  it("includes Nas sync fields in dashboard integration health panel", async () => {
    delete process.env.NAS_API_BASE_URL;
    delete process.env.NAS_API_TOKEN;
    delete process.env.NAS_COMMUNITY_ID;

    const response = await GET_DASHBOARD_PANEL(
      new Request("http://localhost/api/dashboard/panels?panel=health"),
    );
    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      items: Array<{
        provider: string;
        status: string;
        missingFields: string[];
        tokenConfigured: boolean;
        baseUrlHost: string | null;
        checkedAt: string | null;
        lastSuccessfulCheckAt: string | null;
        lastSyncMethod: string | null;
        lastSyncStatus: string | null;
        lastOrdersSyncAt: string | null;
        lastMembersSyncAt: string | null;
        lastSyncError: string | null;
      }>;
    };

    const nas = json.items.find((item) => item.provider === "nas");
    expect(nas).toBeTruthy();
    expect(nas?.status).toBe("not_connected");
    expect(nas?.missingFields.length).toBeGreaterThan(0);
    expect(nas?.tokenConfigured).toBe(false);
    expect(nas?.baseUrlHost).toBeNull();
    expect(nas?.checkedAt).toBeTruthy();
    expect(JSON.stringify(json)).not.toContain("nas_integration_secret_token");
  });

  it("returns connected or error safely when credentials are configured", async () => {
    process.env.NAS_API_BASE_URL = "https://api.partner.nas.io";
    process.env.NAS_API_TOKEN = "nas_integration_secret_token";
    process.env.NAS_COMMUNITY_ID = "community-1";

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 })),
    );

    const response = await GET_NAS_HEALTH();
    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      status: string;
      configured: boolean;
      lastError: string | null;
      lastSuccessfulCheckAt: string | null;
    };

    expect(json.configured).toBe(true);
    expect(["connected", "error"]).toContain(json.status);
    expect(JSON.stringify(json)).not.toContain("nas_integration_secret_token");
    if (json.lastError) {
      expect(json.lastError).not.toContain("nas_integration_secret_token");
    }
    if (json.status === "connected") {
      expect(json.lastSuccessfulCheckAt).toBeTruthy();
    }
  });

  it("persists health snapshot to IntegrationConnection and NasSyncState", async () => {
    delete process.env.NAS_API_BASE_URL;
    delete process.env.NAS_API_TOKEN;
    delete process.env.NAS_COMMUNITY_ID;

    await GET_NAS_HEALTH();

    const connection = await prisma.integrationConnection.findUnique({
      where: { provider: "nas" },
      include: { nasSyncState: true },
    });

    expect(connection).toBeTruthy();
    expect(connection?.status).toBe("not_connected");
    expect(connection?.lastCheckedAt).toBeTruthy();
    expect(connection?.nasSyncState?.state).toBeTruthy();

    const snapshot = await getPersistedNasHealthSnapshot();
    expect(snapshot?.status).toBe("not_connected");
    expect(snapshot?.missingFields.length).toBe(3);
  });

  it("credentials route never returns token values", async () => {
    process.env.NAS_API_BASE_URL = "https://api.partner.nas.io";
    process.env.NAS_API_TOKEN = "nas_integration_secret_token";
    process.env.NAS_COMMUNITY_ID = "community-1";

    const response = await GET_NAS_CREDENTIALS();
    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      readiness: string;
      tokenConfigured: boolean;
      baseUrlHost: string | null;
    };

    expect(json.readiness).toBe("ready");
    expect(json.tokenConfigured).toBe(true);
    expect(json.baseUrlHost).toBe("api.partner.nas.io");
    expect(JSON.stringify(json)).not.toContain("nas_integration_secret_token");
  });

  it("persisted credential metadata never stores token values", async () => {
    process.env.NAS_API_BASE_URL = "https://api.partner.nas.io";
    process.env.NAS_API_TOKEN = "nas_integration_secret_token";
    process.env.NAS_COMMUNITY_ID = "community-1";

    await GET_NAS_HEALTH();

    const connection = await prisma.integrationConnection.findUnique({
      where: { provider: "nas" },
    });

    expect(connection?.credentials).toBeTruthy();
    expect(JSON.stringify(connection?.credentials)).not.toContain("nas_integration_secret_token");
    expect(JSON.stringify(connection?.credentials)).toContain("tokenConfigured");
  });

  it("connect route never returns secrets", async () => {
    const response = await POST_NAS_CONNECT();
    expect(response.status).toBe(501);

    const json = (await response.json()) as {
      status: string;
      configuredFields: string[];
    };

    expect(json.status).toBe("manual_env_required");
    expect(json.readiness).toBeDefined();
    expect(JSON.stringify(json)).not.toContain("nas_integration_secret_token");
  });

  it("dashboard health panel surfaces persisted sync metadata after orders sync", async () => {
    setReadyEnv();
    const now = new Date("2026-06-15T15:00:00.000Z");
    const fetchImpl = vi.fn(async () => new Response("not supported", { status: 501 }));

    const { getNasOrders } = await import("@/lib/integrations/nas-sync");
    await getNasOrders(undefined, { fetchImpl, now: () => now });

    const response = await GET_DASHBOARD_PANEL(
      new Request("http://localhost/api/dashboard/panels?panel=health"),
    );
    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      items: Array<{
        lastSyncMethod: string | null;
        lastSyncStatus: string | null;
        lastOrdersSyncAt: string | null;
        lastSyncError: string | null;
      }>;
    };

    const nas = json.items[0];
    expect(nas?.lastSyncMethod).toBe("getOrders");
    expect(nas?.lastSyncStatus).toBe("unsupported");
    expect(nas?.lastOrdersSyncAt).toBe(now.toISOString());
    expect(JSON.stringify(json)).not.toContain("nas_integration_secret_token");
  });

  it("rejects unauthenticated health access", async () => {
    const { getDashboardSessionForApiRequest } = await import("@/lib/dashboard-auth");
    vi.mocked(getDashboardSessionForApiRequest).mockResolvedValueOnce(null);

    const response = await GET_NAS_HEALTH();
    expect(response.status).toBe(401);
  });
});
