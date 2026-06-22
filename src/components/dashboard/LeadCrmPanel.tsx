"use client";

import type { LeadRecord } from "@/lib/dashboard/leads";

const STATUS_OPTIONS = ["active", "nurture", "converted", "closed"] as const;

function statusClass(status: string): string {
  switch (status) {
    case "nurture":
      return "dashboard-tag dashboard-tag-nurture";
    case "converted":
      return "dashboard-tag dashboard-tag-converted";
    case "closed":
      return "dashboard-tag dashboard-tag-closed";
    default:
      return "dashboard-tag";
  }
}

type LeadCrmPanelProps = {
  leads: LeadRecord[];
  loading: boolean;
  onStatusChange: (sessionId: string, status: string) => Promise<void>;
  updatingId: string | null;
};

export function LeadCrmPanel({ leads, loading, onStatusChange, updatingId }: LeadCrmPanelProps) {
  if (loading) {
    return (
      <section className="dashboard-panel">
        <h2>Lead CRM</h2>
        <div className="dashboard-loading">Loading leads…</div>
      </section>
    );
  }

  return (
    <section className="dashboard-panel">
      <h2>Lead CRM</h2>
      {leads.length === 0 ? (
        <p className="dashboard-empty">No funnel sessions yet. Leads appear here after prospects chat.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Rep</th>
                <th>Intent</th>
                <th>Status</th>
                <th>Last message</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr key={lead.id}>
                  <td>{lead.repDisplayName}</td>
                  <td>{lead.intent ?? "unknown"}</td>
                  <td>
                    <select
                      value={lead.status}
                      disabled={updatingId === lead.id}
                      onChange={(event) => void onStatusChange(lead.id, event.target.value)}
                      aria-label={`Update status for ${lead.repDisplayName}`}
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>{lead.lastMessage ? lead.lastMessage.slice(0, 80) : "—"}</td>
                  <td>{new Date(lead.updatedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export { statusClass };
