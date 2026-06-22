"use client";

import type { IntegrationHealthItem } from "@/lib/dashboard/panels";

type IntegrationHealthPanelProps = {
  items: IntegrationHealthItem[];
  loading: boolean;
};

function statusClass(status: string): string {
  if (status === "connected" || status === "ok") return "dashboard-status-ok";
  if (status === "error") return "dashboard-status-bad";
  if (status === "misconfigured" || status === "unsupported" || status === "not_connected") {
    return "dashboard-status-warn";
  }
  return "dashboard-status-warn";
}

function formatFieldList(fields: string[]) {
  if (fields.length === 0) return "—";
  return fields.join(", ");
}

function formatTimestamp(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

function formatBoolean(value: boolean) {
  return value ? "yes" : "no";
}

function NasSyncDetails({ item }: { item: IntegrationHealthItem }) {
  if (item.provider !== "nas") return null;

  return (
    <div className="dashboard-integration-details">
      <dl className="dashboard-detail-grid">
        <div>
          <dt>Token configured</dt>
          <dd>{formatBoolean(item.tokenConfigured)}</dd>
        </div>
        <div>
          <dt>API host</dt>
          <dd>{item.baseUrlHost ?? "—"}</dd>
        </div>
        <div>
          <dt>Last successful check</dt>
          <dd>{formatTimestamp(item.lastSuccessfulCheckAt)}</dd>
        </div>
        <div>
          <dt>Last sync method</dt>
          <dd>{item.lastSyncMethod ?? "—"}</dd>
        </div>
        <div>
          <dt>Last sync status</dt>
          <dd className={item.lastSyncStatus ? statusClass(item.lastSyncStatus) : undefined}>
            {item.lastSyncStatus ?? "—"}
          </dd>
        </div>
        <div>
          <dt>Last sync</dt>
          <dd>{formatTimestamp(item.lastSyncedAt)}</dd>
        </div>
        <div>
          <dt>Last orders sync</dt>
          <dd>{formatTimestamp(item.lastOrdersSyncAt)}</dd>
        </div>
        <div>
          <dt>Last members sync</dt>
          <dd>{formatTimestamp(item.lastMembersSyncAt)}</dd>
        </div>
        <div className="dashboard-detail-span">
          <dt>Last sync error</dt>
          <dd>{item.lastSyncError ?? "—"}</dd>
        </div>
      </dl>
      <p className="dashboard-integration-note">
        Nas sync is optional and informational. Rankhackers.io remains the source of truth for
        referrals, CRM, team tree, attribution, and compliance.
      </p>
    </div>
  );
}

export function IntegrationHealthPanel({ items, loading }: IntegrationHealthPanelProps) {
  if (loading) {
    return (
      <section className="dashboard-panel">
        <h2>Integration health</h2>
        <div className="dashboard-loading">Loading integrations…</div>
      </section>
    );
  }

  return (
    <section className="dashboard-panel">
      <h2>Integration health</h2>
      {items.length === 0 ? (
        <p className="dashboard-empty">No integrations configured.</p>
      ) : (
        <div className="dashboard-integration-stack">
          {items.map((item) => (
            <article key={item.provider} className="dashboard-integration-card">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>Status</th>
                    <th>Configured fields</th>
                    <th>Missing fields</th>
                    <th>Last check</th>
                    <th>Health error</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{item.provider}</td>
                    <td className={statusClass(item.status)}>{item.status}</td>
                    <td>{item.configured ? formatFieldList(item.configuredFields) : "no"}</td>
                    <td>{formatFieldList(item.missingFields)}</td>
                    <td>{formatTimestamp(item.checkedAt)}</td>
                    <td>{item.lastError ?? "—"}</td>
                  </tr>
                </tbody>
              </table>
              <NasSyncDetails item={item} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
