"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LeadDetailView } from "@/lib/crm/profile";
import type { LeadProfileView } from "@/lib/crm/profile-map";

type PipelineStage = { stage: string; count: number };

type AdvancedCrmPanelProps = {
  onRefresh?: () => void;
};

const STAGE_OPTIONS = [
  "new",
  "engaged",
  "hot",
  "booked",
  "purchased",
  "joined",
  "nurture",
  "closed",
  "do_not_contact",
];

const PAGE_SIZE = 20;

export function AdvancedCrmPanel({ onRefresh }: AdvancedCrmPanelProps) {
  const [leads, setLeads] = useState<LeadProfileView[]>([]);
  const [pipeline, setPipeline] = useState<PipelineStage[]>([]);
  const [selected, setSelected] = useState<LeadDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState("");
  const [scoreFilter, setScoreFilter] = useState("");
  const [consentFilter, setConsentFilter] = useState("");
  const [page, setPage] = useState(1);
  const loadRequestId = useRef(0);

  const loadCrm = useCallback(async () => {
    const requestId = loadRequestId.current + 1;
    loadRequestId.current = requestId;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (stageFilter) params.set("stage", stageFilter);
      if (scoreFilter) params.set("scoreBand", scoreFilter);
      if (consentFilter) params.set("consent", consentFilter);

      const [leadResponse, pipelineResponse] = await Promise.all([
        fetch(`/api/crm/leads?${params.toString()}`),
        fetch("/api/crm/pipeline"),
      ]);

      if (loadRequestId.current !== requestId) return;

      if (leadResponse.ok) {
        const data = (await leadResponse.json()) as { leads: LeadProfileView[] };
        setLeads(data.leads);
      }

      if (pipelineResponse.ok) {
        const data = (await pipelineResponse.json()) as { stages: PipelineStage[] };
        setPipeline(data.stages);
      }
    } finally {
      if (loadRequestId.current === requestId) {
        setLoading(false);
      }
    }
  }, [stageFilter, scoreFilter, consentFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCrm();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadCrm]);

  const pageCount = Math.max(1, Math.ceil(leads.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visibleLeads = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return leads.slice(start, start + PAGE_SIZE);
  }, [leads, safePage]);

  async function openLead(leadId: string) {
    const response = await fetch(`/api/crm/leads/${leadId}`);
    if (!response.ok) return;
    const data = (await response.json()) as { lead: LeadDetailView };
    setSelected(data.lead);
  }

  async function updateStage(leadId: string, pipelineStage: string) {
    await fetch(`/api/crm/leads/${leadId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pipelineStage }),
    });
    await loadCrm();
    if (selected?.id === leadId) await openLead(leadId);
    onRefresh?.();
  }

  return (
    <section className="dashboard-panel crm-panel">
      <div className="dashboard-panel-head">
        <h2>Advanced CRM</h2>
        <button type="button" className="dashboard-btn" onClick={() => void loadCrm()}>
          Refresh CRM
        </button>
      </div>

      <div className="crm-filters">
        <select
          value={stageFilter}
          onChange={(event) => {
            setStageFilter(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by stage"
        >
          <option value="">All stages</option>
          {STAGE_OPTIONS.map((stage) => (
            <option key={stage} value={stage}>
              {stage}
            </option>
          ))}
        </select>
        <select
          value={scoreFilter}
          onChange={(event) => {
            setScoreFilter(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by score"
        >
          <option value="">All scores</option>
          <option value="hot">Hot</option>
          <option value="warm">Warm</option>
          <option value="cold">Cold</option>
        </select>
        <select
          value={consentFilter}
          onChange={(event) => {
            setConsentFilter(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by consent"
        >
          <option value="">Any consent</option>
          <option value="email">Email consent</option>
          <option value="sms">SMS consent</option>
          <option value="voice">Voice consent</option>
          <option value="missing">No consent recorded</option>
        </select>
      </div>

      {pipeline.length > 0 ? (
        <div className="crm-pipeline-row">
          {pipeline.map((item) => (
            <span key={item.stage} className="dashboard-tag">
              {item.stage}: {item.count}
            </span>
          ))}
        </div>
      ) : null}

      {!loading && leads.length > PAGE_SIZE ? (
        <div className="crm-pagination" aria-label="CRM pagination">
          <span>
            Showing {(safePage - 1) * PAGE_SIZE + 1}-{Math.min(safePage * PAGE_SIZE, leads.length)} of{" "}
            {leads.length} leads
          </span>
          <div className="crm-pagination-actions">
            <button
              type="button"
              className="dashboard-btn dashboard-btn-ghost"
              disabled={safePage <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </button>
            <span>
              Page {safePage} of {pageCount}
            </span>
            <button
              type="button"
              className="dashboard-btn dashboard-btn-ghost"
              disabled={safePage >= pageCount}
              onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
            >
              Next
            </button>
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="dashboard-loading">Loading CRM intelligence…</div>
      ) : leads.length === 0 ? (
        <p className="dashboard-empty">
          No CRM profiles yet. Profiles are created automatically after prospects chat in the funnel.
        </p>
      ) : (
        <div className="crm-layout crm-layout-stacked">
          <div style={{ overflowX: "auto" }}>
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>Stage</th>
                  <th>Intent</th>
                  <th>Score</th>
                  <th>Next action</th>
                  <th>Risks</th>
                </tr>
              </thead>
              <tbody>
                {visibleLeads.map((lead) => (
                  <tr key={lead.id} onClick={() => void openLead(lead.id)} className="crm-row-clickable">
                    <td>
                      <b>{lead.displayName ?? "Unknown prospect"}</b>
                      <div className="crm-subtle">{lead.email ?? lead.phone ?? lead.repSlug}</div>
                    </td>
                    <td>
                      <select
                        value={lead.pipelineStage}
                        onClick={(event) => event.stopPropagation()}
                        onChange={(event) => void updateStage(lead.id, event.target.value)}
                        aria-label={`Stage for ${lead.displayName ?? lead.id}`}
                      >
                        {STAGE_OPTIONS.map((stage) => (
                          <option key={stage} value={stage}>
                            {stage}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{lead.intentClass.replace(/_/g, " ")}</td>
                    <td>
                      <span className={`crm-score crm-score-${lead.scoreBand}`}>{lead.scoreBand}</span> ({lead.score})
                    </td>
                    <td>
                      {lead.nextBestAction?.slice(0, 90)}
                      {!lead.nextActionExecutable && lead.nextActionBlockedReason ? (
                        <div className="crm-blocked">{lead.nextActionBlockedReason}</div>
                      ) : null}
                    </td>
                    <td>{lead.riskFlags.length > 0 ? lead.riskFlags.join(", ") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selected ? (
            <>
              <section className="crm-detail">
                <div className="crm-detail-head">
                  <h3>{selected.displayName ?? "Prospect detail"}</h3>
                  <button type="button" className="dashboard-btn dashboard-btn-ghost" onClick={() => setSelected(null)}>
                    Close
                  </button>
                </div>
                <p className="crm-subtle">{selected.summary}</p>
                <div className="crm-detail-grid">
                  <p>
                    <strong>Stage:</strong> {selected.pipelineStage.replace(/_/g, " ")}
                  </p>
                  <p>
                    <strong>Intent:</strong> {selected.intentClass.replace(/_/g, " ")}
                  </p>
                  <p>
                    <strong>Score:</strong>{" "}
                    <span className={`crm-score crm-score-${selected.scoreBand}`}>{selected.scoreBand}</span> (
                    {selected.score}) — {selected.scoreReason}
                  </p>
                  <p>
                    <strong>Next best action:</strong> {selected.nextBestAction}
                  </p>
                  <p>
                    <strong>Consent:</strong> email {selected.consent.email ? "yes" : "no"} · sms{" "}
                    {selected.consent.sms ? "yes" : "no"} · voice {selected.consent.voice ? "yes" : "no"}
                  </p>
                  {selected.email || selected.phone || selected.location ? (
                    <p>
                      <strong>Contact:</strong> {[selected.email, selected.phone, selected.location].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                  {selected.objections.length > 0 ? (
                    <p>
                      <strong>Objections:</strong> {selected.objections.join(", ")}
                    </p>
                  ) : null}
                  {selected.interestSignals.length > 0 ? (
                    <p>
                      <strong>Interest:</strong> {selected.interestSignals.join(", ")}
                    </p>
                  ) : null}
                  {selected.riskFlags.length > 0 ? (
                    <p className="crm-blocked">
                      <strong>Risk flags:</strong> {selected.riskFlags.join(", ")}
                    </p>
                  ) : null}
                </div>
                {selected.tasks.length > 0 ? (
                  <div>
                    <strong>Tasks</strong>
                    <ul className="crm-task-list">
                      {selected.tasks.map((task) => (
                        <li key={task.id}>
                          {task.title}
                          {task.blockedByConsent ? " (blocked — consent required)" : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {selected.notes.length > 0 ? (
                  <div>
                    <strong>Notes</strong>
                    <ul className="crm-task-list">
                      {selected.notes.map((note) => (
                        <li key={note.id}>
                          {note.content} <span className="crm-subtle">— {note.author}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>

              <section className="crm-chat-transcript" aria-label="Funnel conversation">
                <h4>Conversation</h4>
                {selected.messages.length === 0 ? (
                  <p className="crm-subtle">No messages in this session yet.</p>
                ) : (
                  <div className="crm-chat-messages">
                    {selected.messages.map((message) => (
                      <article
                        key={message.id}
                        className={`crm-chat-bubble crm-chat-${message.role}`}
                      >
                        <header>{message.role === "user" ? "Prospect" : "Assistant"}</header>
                        <p>{message.content}</p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
