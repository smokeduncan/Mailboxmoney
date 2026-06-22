/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockHeaders = vi.fn();
const mockCookies = vi.fn();

vi.mock("next/headers", () => ({
  headers: () => mockHeaders(),
  cookies: () => mockCookies(),
}));

vi.mock("@/lib/rep", () => ({
  normalizeRepSlug: (value: string) => value.trim().toLowerCase(),
  getRepBySlug: vi.fn(async (slug: string) =>
    slug === "benjamin-smokovich"
      ? { slug: "benjamin-smokovich", displayName: "Benjamin Smokovich" }
      : null,
  ),
}));

describe("dashboard bearer auth for Hermes", () => {
  beforeEach(() => {
    vi.resetModules();
    mockCookies.mockResolvedValue({
      get: () => undefined,
    });
    process.env.DASHBOARD_ACCESS_TOKEN = "test-dashboard-token";
  });

  it("accepts Authorization Bearer + X-Rep-Slug", async () => {
    mockHeaders.mockResolvedValue(
      new Headers({
        authorization: "Bearer test-dashboard-token",
        "x-rep-slug": "benjamin-smokovich",
      }),
    );

    const { getDashboardSessionFromBearerHeaders } = await import("@/lib/dashboard-auth");
    const session = await getDashboardSessionFromBearerHeaders();

    expect(session).toEqual({
      repSlug: "benjamin-smokovich",
      displayName: "Benjamin Smokovich",
    });
  });

  it("rejects invalid bearer tokens", async () => {
    mockHeaders.mockResolvedValue(
      new Headers({
        authorization: "Bearer wrong-token",
        "x-rep-slug": "benjamin-smokovich",
      }),
    );

    const { getDashboardSessionFromBearerHeaders } = await import("@/lib/dashboard-auth");
    const session = await getDashboardSessionFromBearerHeaders();

    expect(session).toBeNull();
  });
});
