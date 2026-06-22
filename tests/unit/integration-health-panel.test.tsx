import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { IntegrationHealthPanel } from "@/components/dashboard/IntegrationHealthPanel";
import type { IntegrationHealthItem } from "@/lib/dashboard/panels";

const nasItem: IntegrationHealthItem = {
  provider: "nas",
  status: "misconfigured",
  lastError: "NAS_API_TOKEN is required",
  connectedAt: null,
  configured: true,
  configuredFields: ["NAS_API_BASE_URL"],
  missingFields: ["NAS_API_TOKEN", "NAS_COMMUNITY_ID"],
  checkedAt: "2026-06-15T12:00:00.000Z",
  lastSuccessfulCheckAt: null,
  tokenConfigured: false,
  baseUrlHost: "api.partner.nas.io",
  lastSyncMethod: "getOrders",
  lastSyncStatus: "not_connected",
  lastSyncedAt: "2026-06-15T11:00:00.000Z",
  lastOrdersSyncAt: "2026-06-15T11:00:00.000Z",
  lastMembersSyncAt: null,
  lastSyncError: "Nas official credentials are not configured",
};

describe("IntegrationHealthPanel", () => {
  it("renders Nas health and sync status without secret-shaped values", () => {
    render(<IntegrationHealthPanel items={[nasItem]} loading={false} />);

    expect(screen.getByText("Integration health")).toBeInTheDocument();
    expect(screen.getByText("nas")).toBeInTheDocument();
    expect(screen.getByText("misconfigured")).toBeInTheDocument();
    expect(screen.getByText("NAS_API_BASE_URL")).toBeInTheDocument();
    expect(screen.getByText("NAS_API_TOKEN, NAS_COMMUNITY_ID")).toBeInTheDocument();
    expect(screen.getByText("Token configured")).toBeInTheDocument();
    expect(screen.getByText("API host")).toBeInTheDocument();
    expect(screen.getByText("api.partner.nas.io")).toBeInTheDocument();
    expect(screen.getByText("getOrders")).toBeInTheDocument();
    expect(screen.getByText("Last orders sync")).toBeInTheDocument();
    expect(screen.getByText(/Rankhackers.io remains the source of truth/i)).toBeInTheDocument();

    const serialized = document.body.textContent ?? "";
    expect(serialized).not.toMatch(/Bearer\s+[A-Za-z0-9._-]+/);
    expect(serialized).not.toContain("nas_super_secret");
  });

  it("shows loading state", () => {
    render(<IntegrationHealthPanel items={[]} loading />);
    expect(screen.getByText(/Loading integrations/i)).toBeInTheDocument();
  });
});
