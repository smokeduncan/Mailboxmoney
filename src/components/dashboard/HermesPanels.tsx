"use client";

import { useCallback, useEffect, useState } from "react";
import type { HermesActionItem, HermesApprovalItem } from "@/lib/dashboard/panels";

type HermesPanelsProps = {
  approvals: HermesApprovalItem[];
  actions: HermesActionItem[];
  loading: boolean;
  onRefresh?: () => void;
};

export function HermesPanels({ approvals, actions, loading, onRefresh }: HermesPanelsProps) {
  const [canManage, setCanManage] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadPermissions() {
      try {
        const response = await fetch("/api/hermes/authorization");
        if (!response.ok) return;

        const data = (await response.json()) as { canManage?: boolean };
        setCanManage(Boolean(data.canManage));
      } catch {
        setCanManage(false);
      }
    }

    void loadPermissions();
  }, []);

  const handleApprove = useCallback(
    async (approvalId: string) => {
      setBusyId(approvalId);
      setError(null);
      setMessage(null);

      try {
        const response = await fetch(`/api/hermes/approvals/${approvalId}/approve`, {
          method: "POST",
        });

        const data = (await response.json()) as { error?: string; actionStatus?: string };

        if (!response.ok) {
          throw new Error(data.error ?? "Approval failed");
        }

        setMessage(`Action approved and marked ${data.actionStatus ?? "executed"}.`);
        onRefresh?.();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Approval failed");
      } finally {
        setBusyId(null);
      }
    },
    [onRefresh],
  );

  const handleReject = useCallback(
    async (approvalId: string) => {
      const reason = rejectReason.trim();
      if (!reason) {
        setError("Enter a rejection reason.");
        return;
      }

      setBusyId(approvalId);
      setError(null);
      setMessage(null);

      try {
        const response = await fetch(`/api/hermes/approvals/${approvalId}/reject`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason }),
        });

        const data = (await response.json()) as { error?: string };

        if (!response.ok) {
          throw new Error(data.error ?? "Rejection failed");
        }

        setRejectingId(null);
        setRejectReason("");
        setMessage("Action rejected.");
        onRefresh?.();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Rejection failed");
      } finally {
        setBusyId(null);
      }
    },
    [onRefresh, rejectReason],
  );

  if (loading) {
    return (
      <>
        <section className="dashboard-panel">
          <h2>Hermes approvals</h2>
          <div className="dashboard-loading">Loading approvals…</div>
        </section>
        <section className="dashboard-panel">
          <h2>Recent Hermes actions</h2>
          <div className="dashboard-loading">Loading actions…</div>
        </section>
      </>
    );
  }

  return (
    <>
      <section className="dashboard-panel hermes-approvals-panel">
        <h2>Hermes approvals</h2>
        <p className="dashboard-panel-copy">
          Sensitive Hermes actions wait here until the org owner approves or rejects them.
        </p>

        {message ? <p className="hermes-auth-success">{message}</p> : null}
        {error ? <p className="login-error">{error}</p> : null}

        {approvals.length === 0 ? (
          <p className="dashboard-empty">No pending Hermes approvals.</p>
        ) : (
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Summary</th>
                <th>Requested by</th>
                <th>Created</th>
                {canManage ? <th>Decision</th> : null}
              </tr>
            </thead>
            <tbody>
              {approvals.map((item) => (
                <tr key={item.id}>
                  <td>{item.actionType}</td>
                  <td>{item.summary ?? "—"}</td>
                  <td>{item.requestedBy}</td>
                  <td>{new Date(item.createdAt).toLocaleString()}</td>
                  {canManage ? (
                    <td>
                      {rejectingId === item.id ? (
                        <div className="hermes-approval-reject-box">
                          <input
                            className="hermes-approval-reject-input"
                            onChange={(event) => setRejectReason(event.target.value)}
                            placeholder="Rejection reason"
                            value={rejectReason}
                          />
                          <div className="hermes-approval-actions">
                            <button
                              className="dashboard-btn dashboard-btn-ghost"
                              disabled={busyId === item.id}
                              onClick={() => {
                                setRejectingId(null);
                                setRejectReason("");
                              }}
                              type="button"
                            >
                              Cancel
                            </button>
                            <button
                              className="dashboard-btn hermes-btn-danger"
                              disabled={busyId === item.id}
                              onClick={() => void handleReject(item.id)}
                              type="button"
                            >
                              Confirm reject
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="hermes-approval-actions">
                          <button
                            className="dashboard-btn"
                            disabled={busyId === item.id}
                            onClick={() => void handleApprove(item.id)}
                            type="button"
                          >
                            {busyId === item.id ? "Working…" : "Approve"}
                          </button>
                          <button
                            className="dashboard-btn dashboard-btn-ghost"
                            disabled={busyId === item.id}
                            onClick={() => {
                              setRejectingId(item.id);
                              setRejectReason("");
                              setError(null);
                            }}
                            type="button"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="dashboard-panel">
        <h2>Recent Hermes actions</h2>
        {actions.length === 0 ? (
          <p className="dashboard-empty">No Hermes actions logged yet.</p>
        ) : (
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Status</th>
                <th>Summary</th>
                <th>Policy</th>
                <th>Latest audit</th>
                <th>Actor</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {actions.map((item) => (
                <tr key={item.id}>
                  <td>{item.actionType}</td>
                  <td>{item.status}</td>
                  <td>{item.summary ?? "—"}</td>
                  <td>{item.policyDecision ?? "—"}</td>
                  <td>
                    {item.latestAuditEvent ? (
                      <>
                        <div>{item.latestAuditEvent}</div>
                        {item.latestAuditSummary ? (
                          <div className="dashboard-table-subtext">{item.latestAuditSummary}</div>
                        ) : null}
                        {item.approvalDecidedBy ? (
                          <div className="dashboard-table-subtext">
                            {item.status === "failed" && item.approvalNotes
                              ? `Rejected by ${item.approvalDecidedBy}: ${item.approvalNotes}`
                              : `Decided by ${item.approvalDecidedBy}`}
                          </div>
                        ) : null}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>{item.latestAuditActor ?? item.requestedBy}</td>
                  <td>{new Date(item.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
