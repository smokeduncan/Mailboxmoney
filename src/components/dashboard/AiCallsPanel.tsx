"use client";

import { useState } from "react";
import type { CallsSummaryResult, RebuttalPanelItem } from "@/lib/dashboard/panels";
import { CALL_OUTCOME_DISPOSITIONS } from "@/lib/crm/call-outcomes";

type AiCallsPanelProps = {
  summary: CallsSummaryResult | null;
  rebuttals: RebuttalPanelItem[];
  loading: boolean;
  onRefresh: () => void;
};

function formatDuration(seconds: number | null) {
  if (seconds === null) return "—";
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

export function AiCallsPanel({ summary, rebuttals, loading, onRefresh }: AiCallsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Record<string, {
    disposition: string;
    durationSec: string;
    transcriptSummary: string;
    nextStep: string;
    rebuttalIds: string[];
    failReason: string;
    cancelReason: string;
  }>>({});

  function getForm(callId: string) {
    return (
      formState[callId] ?? {
        disposition: "callback_requested",
        durationSec: "120",
        transcriptSummary: "",
        nextStep: "",
        rebuttalIds: [],
        failReason: "",
        cancelReason: "",
      }
    );
  }

  function updateForm(callId: string, patch: Partial<ReturnType<typeof getForm>>) {
    setFormState((current) => ({
      ...current,
      [callId]: { ...getForm(callId), ...patch },
    }));
  }

  async function postAction(callId: string, path: string, body?: unknown) {
    setBusyId(callId);
    setError(null);
    try {
      const response = await fetch(`/api/calls/${callId}/${path}`, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) {
        const json = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(json?.error ?? `Request failed (${response.status})`);
      }
      onRefresh();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <section className="dashboard-panel">
        <h2>AI calls</h2>
        <div className="dashboard-loading">Loading calls…</div>
      </section>
    );
  }

  return (
    <section className="dashboard-panel">
      <h2>AI calls</h2>
      {error ? <p className="login-error">{error}</p> : null}
      {summary ? (
        <>
          <p className="dashboard-empty" style={{ marginBottom: 12 }}>
            {summary.total} total · {summary.completed} completed · {summary.inProgress} in review ·{" "}
            {summary.drafts} drafts · {summary.failed} failed · {summary.cancelled} cancelled
          </p>
          {summary.recent.length === 0 ? (
            <p className="dashboard-empty">No AI calls logged yet. Voice drafts appear after nurture processing.</p>
          ) : (
            <div className="dashboard-stack">
              {summary.recent.map((call) => {
                const form = getForm(call.id);
                const isExpanded = expandedId === call.id;
                const isBusy = busyId === call.id;

                return (
                  <article key={call.id} className="dashboard-card" style={{ padding: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                      <div>
                        <strong>{call.phone}</strong>
                        <div className="dashboard-empty" style={{ marginTop: 4 }}>
                          {call.status}
                          {call.disposition ? ` · ${call.disposition}` : ""}
                          {call.durationSec !== null ? ` · ${formatDuration(call.durationSec)}` : ""}
                        </div>
                        {call.transcriptSummary ? (
                          <p style={{ marginTop: 8, fontSize: 14 }}>{call.transcriptSummary}</p>
                        ) : null}
                        {call.completedAt ? (
                          <p className="dashboard-empty" style={{ marginTop: 4 }}>
                            Completed {new Date(call.completedAt).toLocaleString()}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        className="dashboard-btn"
                        onClick={() => setExpandedId(isExpanded ? null : call.id)}
                      >
                        {isExpanded ? "Hide" : "Manage"}
                      </button>
                    </div>

                    {isExpanded ? (
                      <div className="dashboard-stack" style={{ marginTop: 12 }}>
                        {call.status === "approved" ? (
                          <button
                            type="button"
                            className="dashboard-btn"
                            disabled={isBusy}
                            onClick={() => void postAction(call.id, "start")}
                          >
                            Start review
                          </button>
                        ) : null}

                        {call.status === "approved" || call.status === "in_progress" ? (
                          <>
                            <label className="dashboard-empty">
                              Disposition
                              <select
                                className="dashboard-input"
                                value={form.disposition}
                                onChange={(event) =>
                                  updateForm(call.id, { disposition: event.target.value })
                                }
                              >
                                {CALL_OUTCOME_DISPOSITIONS.map((value) => (
                                  <option key={value} value={value}>
                                    {value.replaceAll("_", " ")}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="dashboard-empty">
                              Duration (seconds)
                              <input
                                className="dashboard-input"
                                value={form.durationSec}
                                onChange={(event) =>
                                  updateForm(call.id, { durationSec: event.target.value })
                                }
                              />
                            </label>
                            <label className="dashboard-empty">
                              Transcript summary
                              <textarea
                                className="dashboard-input"
                                rows={3}
                                value={form.transcriptSummary}
                                onChange={(event) =>
                                  updateForm(call.id, { transcriptSummary: event.target.value })
                                }
                              />
                            </label>
                            <label className="dashboard-empty">
                              Next step / follow-up task
                              <input
                                className="dashboard-input"
                                value={form.nextStep}
                                onChange={(event) =>
                                  updateForm(call.id, { nextStep: event.target.value })
                                }
                              />
                            </label>
                            {rebuttals.length > 0 ? (
                              <fieldset>
                                <legend className="dashboard-empty">Rebuttals used</legend>
                                {rebuttals.slice(0, 6).map((rebuttal) => (
                                  <label key={rebuttal.id} className="dashboard-empty">
                                    <input
                                      type="checkbox"
                                      checked={form.rebuttalIds.includes(rebuttal.id)}
                                      onChange={(event) => {
                                        const next = event.target.checked
                                          ? [...form.rebuttalIds, rebuttal.id]
                                          : form.rebuttalIds.filter((id) => id !== rebuttal.id);
                                        updateForm(call.id, { rebuttalIds: next });
                                      }}
                                    />{" "}
                                    {rebuttal.title}
                                  </label>
                                ))}
                              </fieldset>
                            ) : null}
                            <button
                              type="button"
                              className="dashboard-btn"
                              disabled={isBusy}
                              onClick={() =>
                                void postAction(call.id, "complete", {
                                  disposition: form.disposition,
                                  durationSec: Number(form.durationSec) || 0,
                                  transcriptSummary: form.transcriptSummary,
                                  nextStep: form.nextStep,
                                  rebuttalIds: form.rebuttalIds,
                                })
                              }
                            >
                              Complete outcome
                            </button>
                          </>
                        ) : null}

                        {call.status !== "completed" && call.status !== "cancelled" ? (
                          <div className="dashboard-grid-2">
                            <label className="dashboard-empty">
                              Fail reason
                              <input
                                className="dashboard-input"
                                value={form.failReason}
                                onChange={(event) =>
                                  updateForm(call.id, { failReason: event.target.value })
                                }
                              />
                            </label>
                            <button
                              type="button"
                              className="dashboard-btn"
                              disabled={isBusy || !form.failReason.trim()}
                              onClick={() =>
                                void postAction(call.id, "fail", { reason: form.failReason })
                              }
                            >
                              Mark failed
                            </button>
                            <label className="dashboard-empty">
                              Cancel reason
                              <input
                                className="dashboard-input"
                                value={form.cancelReason}
                                onChange={(event) =>
                                  updateForm(call.id, { cancelReason: event.target.value })
                                }
                              />
                            </label>
                            <button
                              type="button"
                              className="dashboard-btn"
                              disabled={isBusy || !form.cancelReason.trim()}
                              onClick={() =>
                                void postAction(call.id, "cancel", { reason: form.cancelReason })
                              }
                            >
                              Cancel call
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <p className="dashboard-empty">Call summary unavailable.</p>
      )}
    </section>
  );
}
