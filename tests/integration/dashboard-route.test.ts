/** @vitest-environment node */
import "./load-env";
import { describe, expect, it } from "vitest";
import { getDashboardKpis } from "@/lib/dashboard/kpis";
import { listDashboardLeads } from "@/lib/dashboard/leads";
import { getCallsSummary, getIntegrationHealth, getRebuttalPanelItems } from "@/lib/dashboard/panels";
import { getTeamTree } from "@/lib/dashboard/tree";
import { isDashboardAccessTokenValid } from "@/lib/dashboard-auth";
import { env } from "@/lib/env";

const hasDatabase = Boolean(env.databaseUrl);

describe.skipIf(!hasDatabase)("Dashboard data layer", () => {
  it("returns KPI aggregates for the default sponsor org", async () => {
    const kpis = await getDashboardKpis("benjamin-smokovich");
    expect(kpis).not.toBeNull();
    expect(kpis?.repSlug).toBe("benjamin-smokovich");
    expect(kpis?.signups).toBeGreaterThanOrEqual(0);
  });

  it("returns nested team tree for the default sponsor", async () => {
    const tree = await getTeamTree("benjamin-smokovich");
    expect(tree).not.toBeNull();
    expect(tree?.root.displayName).toBe("Benjamin Smokovich");
    expect(tree?.root.children.length).toBeGreaterThan(0);
  });

  it("lists funnel sessions as CRM leads", async () => {
    const leads = await listDashboardLeads("benjamin-smokovich");
    expect(leads).not.toBeNull();
    expect(Array.isArray(leads?.leads)).toBe(true);
  });

  it("returns operational panel data", async () => {
    const [calls, rebuttals, health] = await Promise.all([
      getCallsSummary("benjamin-smokovich"),
      getRebuttalPanelItems(),
      getIntegrationHealth(),
    ]);

    expect(calls).not.toBeNull();
    expect(rebuttals.length).toBeGreaterThan(0);
    expect(health.some((item) => item.provider === "nas")).toBe(true);
  });
});

describe("dashboard auth helpers", () => {
  it("validates access token against env configuration", () => {
    const configured = process.env.DASHBOARD_ACCESS_TOKEN?.trim();
    if (configured) {
      expect(isDashboardAccessTokenValid(configured)).toBe(true);
      expect(isDashboardAccessTokenValid("wrong-token")).toBe(false);
    } else {
      expect(isDashboardAccessTokenValid(undefined)).toBe(true);
    }
  });
});
