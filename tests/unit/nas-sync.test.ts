import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import {
  createNasReferralDestination,
  getNasMembers,
  getNasOrders,
  persistNasSyncOutcome,
  resolveNasSyncAccess,
  syncNasLead,
  toPublicNasSyncResult,
} from "@/lib/integrations/nas-sync";
import { assertNasCredentialPayloadIsPublicSafe } from "@/lib/integrations/nas-credentials";

const ORIGINAL_ENV = { ...process.env };
const SECRET = "nas_sync_secret_token_value";
const BASE_URL = "https://api.partner.nas.io";
const SYNC_DEPS = { persist: false as const };

function restoreEnv() {
  process.env = { ...ORIGINAL_ENV };
}

function setReadyEnv() {
  process.env.NAS_API_BASE_URL = BASE_URL;
  process.env.NAS_API_TOKEN = SECRET;
  process.env.NAS_COMMUNITY_ID = "community-1";
}

describe("Nas sync methods", () => {
  afterEach(() => {
    restoreEnv();
    vi.restoreAllMocks();
  });

  it("resolveNasSyncAccess returns not_connected without credentials", () => {
    delete process.env.NAS_API_BASE_URL;
    delete process.env.NAS_API_TOKEN;
    delete process.env.NAS_COMMUNITY_ID;

    const access = resolveNasSyncAccess();
    expect(access.ok).toBe(false);
    if (access.ok) return;
    expect(access.result.status).toBe("not_connected");
  });

  it("resolveNasSyncAccess returns misconfigured for partial credentials", () => {
    process.env.NAS_API_BASE_URL = BASE_URL;
    delete process.env.NAS_API_TOKEN;
    delete process.env.NAS_COMMUNITY_ID;

    const access = resolveNasSyncAccess();
    expect(access.ok).toBe(false);
    if (access.ok) return;
    expect(access.result.status).toBe("misconfigured");
  });

  for (const [name, run] of [
    ["getOrders", () => getNasOrders(undefined, SYNC_DEPS)],
    ["getMembers", () => getNasMembers(undefined, SYNC_DEPS)],
    [
      "createReferralDestination",
      () =>
        createNasReferralDestination(
          { repSlug: "benjamin-smokovich", repProfileId: "rep_1" },
          SYNC_DEPS,
        ),
    ],
    [
      "syncLead",
      () =>
        syncNasLead(
          { leadProfileId: "lead_1", displayName: "Test Lead", email: "lead@example.com" },
          SYNC_DEPS,
        ),
    ],
  ] as const) {
    it(`${name} returns not_connected without credentials`, async () => {
      delete process.env.NAS_API_BASE_URL;
      delete process.env.NAS_API_TOKEN;
      delete process.env.NAS_COMMUNITY_ID;

      const result = await run();
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.status).toBe("not_connected");
    });

    it(`${name} returns misconfigured for partial credentials`, async () => {
      process.env.NAS_API_BASE_URL = BASE_URL;
      delete process.env.NAS_API_TOKEN;
      delete process.env.NAS_COMMUNITY_ID;

      const result = await run();
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.status).toBe("misconfigured");
    });

    it(`${name} returns unsupported for unavailable official endpoint`, async () => {
      setReadyEnv();
      const fetchImpl = vi.fn(async () => new Response("not supported", { status: 501 }));

      const result = await (name === "getOrders"
        ? getNasOrders(undefined, { fetchImpl, persist: false })
        : name === "getMembers"
          ? getNasMembers(undefined, { fetchImpl, persist: false })
          : name === "createReferralDestination"
            ? createNasReferralDestination(
                { repSlug: "benjamin-smokovich", repProfileId: "rep_1" },
                { fetchImpl, persist: false },
              )
            : syncNasLead({ leadProfileId: "lead_1" }, { fetchImpl, persist: false }));

      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.status).toBe("unsupported");
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      const [url] = fetchImpl.mock.calls[0] as [string];
      expect(url.startsWith(BASE_URL)).toBe(true);
    });
  }

  it("getOrders redacts token values from error responses", async () => {
    setReadyEnv();
    const fetchImpl = vi.fn(async () => new Response(`failed with ${SECRET}`, { status: 500 }));
    const result = await getNasOrders(undefined, { fetchImpl, persist: false });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).not.toContain(SECRET);
    const publicResult = toPublicNasSyncResult(result, [SECRET]);
    assertNasCredentialPayloadIsPublicSafe(publicResult, [SECRET]);
  });

  it("getOrders returns mocked successful response", async () => {
    setReadyEnv();
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            items: [
              {
                id: "order_1",
                amount: 99,
                currency: "USD",
                status: "paid",
                createdAt: "2026-06-15T00:00:00.000Z",
              },
            ],
          }),
          { status: 200 },
        ),
    );

    const result = await getNasOrders({ since: "2026-06-01T00:00:00.000Z" }, { fetchImpl, persist: false });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.externalId).toBe("order_1");

    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("https://api.partner.nas.io/orders?");
    expect(url).toContain("since=");
    expect(init.headers).toMatchObject({ "X-Nas-Community-Id": "community-1" });
  });

  it("getMembers returns mocked successful response", async () => {
    setReadyEnv();
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            items: [
              {
                id: "member_1",
                name: "Nas Member",
                email: "member@example.com",
                createdAt: "2026-06-15T00:00:00.000Z",
              },
            ],
          }),
          { status: 200 },
        ),
    );

    const result = await getNasMembers({ limit: 5 }, { fetchImpl, persist: false });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.externalId).toBe("member_1");
    expect(result.data[0]?.displayName).toBe("Nas Member");
  });

  it("createReferralDestination returns mocked successful response", async () => {
    setReadyEnv();
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            id: "ref_1",
            destinationUrl: "https://nas.io/community/ref/benjamin-smokovich",
          }),
          { status: 200 },
        ),
    );

    const result = await createNasReferralDestination(
      {
        repSlug: "benjamin-smokovich",
        repProfileId: "rep_1",
        destinationUrl: "https://rankhackers.io/r/benjamin-smokovich",
      },
      { fetchImpl, persist: false },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.externalId).toBe("ref_1");
    expect(result.data.repSlug).toBe("benjamin-smokovich");
    expect(result.data.url).toBe("https://nas.io/community/ref/benjamin-smokovich");
  });

  it("syncLead returns mocked successful response", async () => {
    setReadyEnv();
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ id: "lead_ext_1", status: "synced", message: "Lead accepted" }),
          { status: 200 },
        ),
    );

    const result = await syncNasLead(
      { leadProfileId: "lead_1", displayName: "Test Lead" },
      { fetchImpl, persist: false },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.externalId).toBe("lead_ext_1");
    expect(result.data.status).toBe("synced");
  });
});

describe.skipIf(!process.env.DATABASE_URL)("Nas sync persistence", () => {
  afterEach(async () => {
    restoreEnv();
    await prisma.nasSyncState.deleteMany();
    await prisma.integrationConnection.deleteMany({ where: { provider: "nas" } });
  });

  it("persists sync outcome metadata without secrets", async () => {
    setReadyEnv();
    const now = new Date("2026-06-15T12:00:00.000Z");

    await persistNasSyncOutcome({
      method: "getOrders",
      result: { ok: false, status: "error", error: `failed with ${SECRET}` },
      now,
    });

    const connection = await prisma.integrationConnection.findUnique({
      where: { provider: "nas" },
      include: { nasSyncState: true },
    });

    expect(connection).toBeTruthy();
    expect(connection?.lastError).not.toContain(SECRET);
    expect(connection?.nasSyncState?.lastOrdersSyncAt?.toISOString()).toBe(now.toISOString());
    expect(JSON.stringify(connection?.credentials)).not.toContain(SECRET);
    expect(JSON.stringify(connection?.nasSyncState?.state)).not.toContain(SECRET);
  });

  it("persists early credential failures as integration state", async () => {
    delete process.env.NAS_API_BASE_URL;
    delete process.env.NAS_API_TOKEN;
    delete process.env.NAS_COMMUNITY_ID;
    const now = new Date("2026-06-15T13:00:00.000Z");

    const result = await getNasOrders(undefined, { now: () => now });

    const connection = await prisma.integrationConnection.findUnique({
      where: { provider: "nas" },
      include: { nasSyncState: true },
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe("not_connected");
    expect(connection?.status).toBe("not_connected");
    expect(connection?.nasSyncState?.lastSyncStatus).toBe("not_connected");
    expect(connection?.nasSyncState?.lastOrdersSyncAt?.toISOString()).toBe(now.toISOString());
  });

  it("persists unsupported sync outcomes as unsupported integration state", async () => {
    setReadyEnv();
    const now = new Date("2026-06-15T14:00:00.000Z");
    const fetchImpl = vi.fn(async () => new Response("not supported", { status: 501 }));

    const result = await getNasMembers(undefined, { fetchImpl, now: () => now });

    const connection = await prisma.integrationConnection.findUnique({
      where: { provider: "nas" },
      include: { nasSyncState: true },
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe("unsupported");
    expect(connection?.status).toBe("unsupported");
    expect(connection?.nasSyncState?.lastSyncStatus).toBe("unsupported");
    expect(connection?.nasSyncState?.lastMembersSyncAt?.toISOString()).toBe(now.toISOString());
  });
});
