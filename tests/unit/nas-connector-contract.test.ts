import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  CommunityLeadSyncResult,
  CommunityMember,
  CommunityOrder,
  CommunityPlatformConnector,
  CommunityReferralDestination,
  ConnectorMethodResult,
} from "@/lib/integrations/community-platform";
import { NasConnector } from "@/lib/integrations/nas-connector";
import { assertNasCredentialPayloadIsPublicSafe } from "@/lib/integrations/nas-credentials";

const ORIGINAL_ENV = { ...process.env };
const SECRET = "nas_contract_secret_token";
const BASE_URL = "https://api.partner.nas.io";

function restoreEnv() {
  process.env = { ...ORIGINAL_ENV };
}

function clearNasEnv() {
  delete process.env.NAS_API_BASE_URL;
  delete process.env.NAS_API_TOKEN;
  delete process.env.NAS_COMMUNITY_ID;
}

function setReadyEnv() {
  process.env.NAS_API_BASE_URL = BASE_URL;
  process.env.NAS_API_TOKEN = SECRET;
  process.env.NAS_COMMUNITY_ID = "community-1";
}

function setPartialEnv() {
  process.env.NAS_API_BASE_URL = BASE_URL;
  delete process.env.NAS_API_TOKEN;
  delete process.env.NAS_COMMUNITY_ID;
}

function setForbiddenZapierEnv() {
  process.env.NAS_API_BASE_URL = "https://hooks.zapier.com/hooks/catch/123/abc";
  process.env.NAS_API_TOKEN = SECRET;
  process.env.NAS_COMMUNITY_ID = "community-1";
}

type SyncMethodContract = {
  name: string;
  invoke: (connector: CommunityPlatformConnector) => Promise<ConnectorMethodResult<unknown>>;
  mockSuccessResponse: () => Response;
  assertSuccess: (data: unknown) => void;
};

const SYNC_METHOD_CONTRACTS: SyncMethodContract[] = [
  {
    name: "createReferralDestination",
    invoke: (connector) =>
      connector.createReferralDestination({
        repSlug: "benjamin-smokovich",
        repProfileId: "rep_1",
      }),
    mockSuccessResponse: () =>
      new Response(
        JSON.stringify({
          id: "ref_contract_1",
          destinationUrl: "https://nas.io/community/ref/benjamin-smokovich",
        }),
        { status: 200 },
      ),
    assertSuccess: (data) => {
      const destination = data as CommunityReferralDestination;
      expect(destination.externalId).toBe("ref_contract_1");
      expect(destination.url).toContain("nas.io");
    },
  },
  {
    name: "getOrders",
    invoke: (connector) => connector.getOrders({ since: "2026-06-01T00:00:00.000Z" }),
    mockSuccessResponse: () =>
      new Response(
        JSON.stringify({
          items: [
            {
              id: "order_contract_1",
              amount: 120,
              currency: "USD",
              status: "paid",
              createdAt: "2026-06-15T00:00:00.000Z",
            },
          ],
        }),
        { status: 200 },
      ),
    assertSuccess: (data) => {
      const orders = data as CommunityOrder[];
      expect(orders).toHaveLength(1);
      expect(orders[0]?.externalId).toBe("order_contract_1");
    },
  },
  {
    name: "getMembers",
    invoke: (connector) => connector.getMembers({ limit: 10 }),
    mockSuccessResponse: () =>
      new Response(
        JSON.stringify({
          items: [
            {
              id: "member_contract_1",
              name: "Contract Member",
              email: "member@example.com",
              createdAt: "2026-06-15T00:00:00.000Z",
            },
          ],
        }),
        { status: 200 },
      ),
    assertSuccess: (data) => {
      const members = data as CommunityMember[];
      expect(members).toHaveLength(1);
      expect(members[0]?.externalId).toBe("member_contract_1");
    },
  },
  {
    name: "syncLead",
    invoke: (connector) =>
      connector.syncLead({
        leadProfileId: "lead_contract_1",
        displayName: "Contract Lead",
        email: "lead@example.com",
      }),
    mockSuccessResponse: () =>
      new Response(
        JSON.stringify({ id: "lead_ext_contract_1", status: "synced", message: "Lead accepted" }),
        { status: 200 },
      ),
    assertSuccess: (data) => {
      const result = data as CommunityLeadSyncResult;
      expect(result.externalId).toBe("lead_ext_contract_1");
      expect(result.status).toBe("synced");
    },
  },
];

function createConnector(deps: { fetchImpl?: typeof fetch; now?: () => Date } = {}) {
  return new NasConnector({ ...deps, persist: false });
}

describe("CommunityPlatformConnector contract", () => {
  afterEach(() => {
    restoreEnv();
    vi.restoreAllMocks();
  });

  describe("getHealth", () => {
    it("returns not_connected without credentials", async () => {
      clearNasEnv();
      const connector = createConnector({ now: () => new Date("2026-06-15T00:00:00.000Z") });
      const health = await connector.getHealth();

      expect(health.status).toBe("not_connected");
      expect(health.configured).toBe(false);
      expect(health.missingFields).toEqual([
        "NAS_API_BASE_URL",
        "NAS_API_TOKEN",
        "NAS_COMMUNITY_ID",
      ]);
      assertNasCredentialPayloadIsPublicSafe(health, [SECRET]);
    });

    it("returns misconfigured for partial credentials", async () => {
      setPartialEnv();
      const connector = createConnector({ now: () => new Date("2026-06-15T00:00:00.000Z") });
      const health = await connector.getHealth();

      expect(health.status).toBe("misconfigured");
      expect(health.configuredFields).toEqual(["NAS_API_BASE_URL"]);
      expect(health.missingFields).toEqual(["NAS_API_TOKEN", "NAS_COMMUNITY_ID"]);
      assertNasCredentialPayloadIsPublicSafe(health, [SECRET]);
    });

    it("returns error for forbidden Zapier/webhook config", async () => {
      setForbiddenZapierEnv();
      const connector = createConnector({ now: () => new Date("2026-06-15T00:00:00.000Z") });
      const health = await connector.getHealth();

      expect(health.status).toBe("error");
      expect(health.lastError).toMatch(/official partner API/i);
      assertNasCredentialPayloadIsPublicSafe(health, [SECRET]);
    });

    it("returns unsupported when official health endpoint is unavailable", async () => {
      setReadyEnv();
      const fetchImpl = vi.fn(async () => new Response("not enabled", { status: 501 }));
      const connector = createConnector({ fetchImpl });
      const health = await connector.getHealth();

      expect(health.status).toBe("unsupported");
      assertNasCredentialPayloadIsPublicSafe(health, [SECRET]);
    });

    it("returns connected for mocked successful health response", async () => {
      setReadyEnv();
      const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
      const connector = createConnector({
        fetchImpl,
        now: () => new Date("2026-06-15T00:00:00.000Z"),
      });
      const health = await connector.getHealth();

      expect(health.status).toBe("connected");
      expect(health.lastSuccessfulCheckAt).toBe("2026-06-15T00:00:00.000Z");
      assertNasCredentialPayloadIsPublicSafe(health, [SECRET]);
    });

    it("redacts provider errors from health payloads", async () => {
      setReadyEnv();
      const fetchImpl = vi.fn(async () => new Response(`failed with ${SECRET}`, { status: 500 }));
      const connector = createConnector({ fetchImpl });
      const health = await connector.getHealth();

      expect(health.status).toBe("error");
      expect(health.lastError).not.toContain(SECRET);
      assertNasCredentialPayloadIsPublicSafe(health, [SECRET]);
    });
  });

  describe.each(SYNC_METHOD_CONTRACTS)("$name", (contract) => {
    it("returns not_connected without credentials", async () => {
      clearNasEnv();
      const connector = createConnector();
      const result = await contract.invoke(connector);

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.status).toBe("not_connected");
      assertNasCredentialPayloadIsPublicSafe(result, [SECRET]);
    });

    it("returns misconfigured for partial credentials", async () => {
      setPartialEnv();
      const connector = createConnector();
      const result = await contract.invoke(connector);

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.status).toBe("misconfigured");
      assertNasCredentialPayloadIsPublicSafe(result, [SECRET]);
    });

    it("returns error for forbidden Zapier/webhook config", async () => {
      setForbiddenZapierEnv();
      const connector = createConnector();
      const result = await contract.invoke(connector);

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.status).toBe("error");
      expect(result.error).toMatch(/official partner API/i);
      assertNasCredentialPayloadIsPublicSafe(result, [SECRET]);
    });

    it("returns unsupported for unavailable official endpoint", async () => {
      setReadyEnv();
      const fetchImpl = vi.fn(async () => new Response("not supported", { status: 501 }));
      const connector = createConnector({ fetchImpl });
      const result = await contract.invoke(connector);

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.status).toBe("unsupported");
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      const [url] = fetchImpl.mock.calls[0] as [string];
      expect(url.startsWith(BASE_URL)).toBe(true);
      assertNasCredentialPayloadIsPublicSafe(result, [SECRET]);
    });

    it("returns mapped safe result for mocked success", async () => {
      setReadyEnv();
      const fetchImpl = vi.fn(async () => contract.mockSuccessResponse());
      const connector = createConnector({ fetchImpl });
      const result = await contract.invoke(connector);

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      contract.assertSuccess(result.data);
      assertNasCredentialPayloadIsPublicSafe(result, [SECRET]);
    });

    it("redacts provider errors from sync responses", async () => {
      setReadyEnv();
      const fetchImpl = vi.fn(async () => new Response(`failed with ${SECRET}`, { status: 500 }));
      const connector = createConnector({ fetchImpl });
      const result = await contract.invoke(connector);

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.status).toBe("error");
      expect(result.error).not.toContain(SECRET);
      assertNasCredentialPayloadIsPublicSafe(result, [SECRET]);
    });
  });
});
