"use client";

import type { DashboardKpis } from "@/lib/dashboard/kpis";

function formatVolume(value: number): string {
  if (value >= 1000) {
    return `$${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`;
  }
  return `$${Math.round(value)}`;
}

type KpiCardsProps = {
  kpis: DashboardKpis | null;
  loading: boolean;
};

const ROLLING_LABEL = "35 rolling days (Sun off)";

export function KpiCards({ kpis, loading }: KpiCardsProps) {
  if (loading) {
    return <div className="dashboard-loading">Loading KPIs…</div>;
  }

  if (!kpis) {
    return <div className="dashboard-empty">KPI data unavailable.</div>;
  }

  const cards = [
    { label: "Total sign-ups", value: String(kpis.signups) },
    { label: `Sign-ups · ${ROLLING_LABEL}`, value: String(kpis.signupsMtd) },
    { label: `Volume · ${ROLLING_LABEL}`, value: formatVolume(kpis.volumeMtd) },
    { label: "Rank-ups", value: String(kpis.rankUps) },
  ];

  return (
    <div className="dashboard-kpi-grid">
      {cards.map((card) => (
        <div key={card.label} className="dashboard-kpi">
          <b>{card.value}</b>
          <span>{card.label}</span>
        </div>
      ))}
    </div>
  );
}
