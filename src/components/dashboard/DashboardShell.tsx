"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { DashboardSession } from "@/lib/dashboard-auth";
import type { DashboardKpis } from "@/lib/dashboard/kpis";
import type {
  CallsSummaryResult,
  HermesActionItem,
  HermesApprovalItem,
  IntegrationHealthItem,
  RebuttalPanelItem,
} from "@/lib/dashboard/panels";
import type { TeamTreeNode } from "@/lib/dashboard/tree";
import { AiCallsPanel } from "@/components/dashboard/AiCallsPanel";
import { HermesChatPanel } from "@/components/dashboard/HermesChatPanel";
import { HermesPanels } from "@/components/dashboard/HermesPanels";
import { HermesAuthorizationPanel } from "@/components/dashboard/HermesAuthorizationPanel";
import { IntegrationHealthPanel } from "@/components/dashboard/IntegrationHealthPanel";
import { CampaignStudioPanel } from "@/components/dashboard/CampaignStudioPanel";
import { KpiCards } from "@/components/dashboard/KpiCards";
import { AdvancedCrmPanel } from "@/components/dashboard/AdvancedCrmPanel";
import { QrManagementPanel } from "@/components/dashboard/QrManagementPanel";
import { RebuttalLibraryPanel } from "@/components/dashboard/RebuttalLibraryPanel";
import { TeamTree } from "@/components/dashboard/TeamTree";

type DashboardShellProps = {
  session: DashboardSession;
  funnelUrl: string;
  qrUrl: string;
};

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return (await response.json()) as T;
}

export function DashboardShell({ session, funnelUrl, qrUrl }: DashboardShellProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<DashboardKpis | null>(null);
  const [treeRoot, setTreeRoot] = useState<TeamTreeNode | null>(null);
  const [calls, setCalls] = useState<CallsSummaryResult | null>(null);
  const [rebuttals, setRebuttals] = useState<RebuttalPanelItem[]>([]);
  const [approvals, setApprovals] = useState<HermesApprovalItem[]>([]);
  const [actions, setActions] = useState<HermesActionItem[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationHealthItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [kpiData, treeData, callData, rebuttalData, approvalData, actionData, healthData] =
        await Promise.all([
          fetchJson<DashboardKpis>("/api/dashboard/kpis"),
          fetchJson<{ root: TeamTreeNode }>("/api/dashboard/tree"),
          fetchJson<CallsSummaryResult>("/api/dashboard/calls-summary"),
          fetchJson<{ items: RebuttalPanelItem[] }>("/api/dashboard/panels?panel=rebuttals"),
          fetchJson<{ items: HermesApprovalItem[] }>("/api/dashboard/panels?panel=approvals"),
          fetchJson<{ items: HermesActionItem[] }>("/api/dashboard/panels?panel=actions"),
          fetchJson<{ items: IntegrationHealthItem[] }>("/api/dashboard/panels?panel=health"),
        ]);

      setKpis(kpiData);
      setTreeRoot(treeData.root);
      setCalls(callData);
      setRebuttals(rebuttalData.items);
      setApprovals(approvalData.items);
      setActions(actionData.items);
      setIntegrations(healthData.items);
    } catch {
      setError("Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDashboard();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadDashboard]);

  async function handleLogout() {
    await fetch("/api/dashboard/session", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  return (
    <main className="dashboard-page">
      <div className="dashboard-shell">
        <header className="dashboard-header">
          <div>
            <p className="dashboard-kicker">Phase 5 · Master Dashboard</p>
            <h1>{session.displayName}</h1>
            <p className="dashboard-subtitle">Live KPIs, team tree, CRM, and operational panels for your org.</p>
          </div>
          <div className="dashboard-actions">
            <button type="button" className="dashboard-btn" onClick={() => void loadDashboard()}>
              Refresh
            </button>
            <button type="button" className="dashboard-btn" onClick={() => void handleLogout()}>
              Sign out
            </button>
          </div>
        </header>

        {error ? <p className="login-error">{error}</p> : null}

        <KpiCards kpis={kpis} loading={loading} />

        <div className="dashboard-grid-2">
          <TeamTree root={treeRoot} loading={loading} />
          <QrManagementPanel repSlug={session.repSlug} funnelUrl={funnelUrl} qrUrl={qrUrl} />
        </div>

        <AdvancedCrmPanel onRefresh={() => void loadDashboard()} />

        <div className="dashboard-stack" style={{ marginTop: 18 }}>
          <AiCallsPanel
            summary={calls}
            rebuttals={rebuttals}
            loading={loading}
            onRefresh={() => void loadDashboard()}
          />
          <RebuttalLibraryPanel items={rebuttals} loading={loading} />
          <HermesChatPanel displayName={session.displayName} repSlug={session.repSlug} />
          <HermesAuthorizationPanel loading={loading} />
          <HermesPanels
            actions={actions}
            approvals={approvals}
            loading={loading}
            onRefresh={() => void loadDashboard()}
          />
          <CampaignStudioPanel repSlug={session.repSlug} />
          <IntegrationHealthPanel items={integrations} loading={loading} />
        </div>
      </div>
    </main>
  );
}
