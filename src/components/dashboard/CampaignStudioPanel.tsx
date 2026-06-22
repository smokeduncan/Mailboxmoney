"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CampaignAssetView } from "@/lib/campaign/assets";
import {
  GENERATION_ASSET_TYPES,
  MAX_CAMPAIGN_GENERATION_VARIANTS,
  type CampaignGenerationAssetType,
} from "@/lib/campaign/generation";
import type { CampaignAssetType, CampaignComplianceStatus } from "@prisma/client";
import {
  CAMPAIGN_ASSET_TYPES,
  CAMPAIGN_COMPLIANCE_STATUSES,
} from "@/lib/campaign/types";

type CampaignStudioPanelProps = {
  repSlug: string;
};

const EDITABLE_STATUSES = CAMPAIGN_COMPLIANCE_STATUSES.filter((status) => status !== "archived");

type GenerationErrorBody = {
  error?: string;
  code?: string;
};

function statusClass(status: CampaignComplianceStatus): string {
  if (status === "approved") return "dashboard-status-ok";
  if (status === "rejected") return "dashboard-status-bad";
  if (status === "archived") return "dashboard-status-warn";
  return "dashboard-status-warn";
}

export function formatCampaignGenerationError(body: GenerationErrorBody | null): string {
  if (body?.code === "unsafe_claim_request") {
    return (
      body.error ??
      "This request includes unsupported income, rank, lifestyle, health, or guarantee claims. Revise the goal or tone and try again."
    );
  }

  if (body?.code === "invalid_variant_count") {
    return body.error ?? `Variant count must be between 1 and ${MAX_CAMPAIGN_GENERATION_VARIANTS}.`;
  }

  if (body?.code === "missing_goal") {
    return body.error ?? "Content goal is required.";
  }

  return body?.error ?? "Unable to generate campaign drafts";
}

function mergeGeneratedAssets(
  current: CampaignAssetView[],
  incoming: CampaignAssetView[],
): CampaignAssetView[] {
  const incomingIds = new Set(incoming.map((asset) => asset.id));
  return [...incoming, ...current.filter((asset) => !incomingIds.has(asset.id))];
}

export function CampaignStudioPanel({ repSlug }: CampaignStudioPanelProps) {
  const [assets, setAssets] = useState<CampaignAssetView[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [scope, setScope] = useState<"org" | "rep">("org");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generationNotice, setGenerationNotice] = useState<string | null>(null);
  const [generationForm, setGenerationForm] = useState({
    goal: "",
    tone: "professional",
    audience: "",
    assetType: "post" as CampaignGenerationAssetType,
    variantCount: 1,
  });
  const [form, setForm] = useState({
    title: "",
    assetType: "post" as CampaignAssetType,
    content: "",
    targetAudience: "",
    funnelSlug: repSlug,
    complianceStatus: "draft" as CampaignComplianceStatus,
  });

  const selected = useMemo(
    () => assets.find((asset) => asset.id === selectedId) ?? null,
    [assets, selectedId],
  );

  const loadAssets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ scope });
      if (statusFilter) params.set("status", statusFilter);
      if (typeFilter) params.set("type", typeFilter);
      if (statusFilter === "archived") params.set("includeArchived", "true");

      const response = await fetch(`/api/campaign/assets?${params.toString()}`);
      if (!response.ok) throw new Error(`Failed to load assets (${response.status})`);

      const data = (await response.json()) as { assets: CampaignAssetView[] };
      setAssets(data.assets);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load campaign assets");
    } finally {
      setLoading(false);
    }
  }, [scope, statusFilter, typeFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAssets();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAssets]);

  function resetForm() {
    setSelectedId(null);
    setForm({
      title: "",
      assetType: "post",
      content: "",
      targetAudience: "",
      funnelSlug: repSlug,
      complianceStatus: "draft",
    });
  }

  function startEdit(asset: CampaignAssetView) {
    setSelectedId(asset.id);
    setForm({
      title: asset.title,
      assetType: asset.assetType,
      content: asset.content,
      targetAudience: asset.targetAudience ?? "",
      funnelSlug: asset.funnelSlug,
      complianceStatus: asset.complianceStatus === "archived" ? "draft" : asset.complianceStatus,
    });
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: form.title.trim(),
        assetType: form.assetType,
        content: form.content,
        targetAudience: form.targetAudience.trim() || null,
        funnelSlug: form.funnelSlug.trim() || repSlug,
        complianceStatus: form.complianceStatus,
      };

      const response = await fetch(
        selected ? `/api/campaign/assets/${selected.id}` : "/api/campaign/assets",
        {
          method: selected ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Save failed (${response.status})`);
      }

      await loadAssets();
      resetForm();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save asset");
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    setGenerationError(null);
    setGenerationNotice(null);
    try {
      const response = await fetch("/api/campaign/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: generationForm.goal.trim(),
          tone: generationForm.tone.trim() || "professional",
          audience: generationForm.audience.trim() || undefined,
          assetType: generationForm.assetType,
          variantCount: generationForm.variantCount,
          funnelSlug: repSlug,
        }),
      });

      const body = (await response.json().catch(() => null)) as
        | ({ assets: CampaignAssetView[]; message?: string })
        | GenerationErrorBody
        | null;

      if (!response.ok) {
        setGenerationError(
          formatCampaignGenerationError(body as GenerationErrorBody | null),
        );
        return;
      }

      const data = body as { assets: CampaignAssetView[]; message?: string };
      setAssets((current) => mergeGeneratedAssets(current, data.assets));
      setGenerationNotice(
        data.message ??
          `Saved ${data.assets.length} draft(s) for compliance review. Nothing was published or sent.`,
      );
      await loadAssets();
    } catch (generateError) {
      setGenerationError(
        generateError instanceof Error ? generateError.message : "Unable to generate campaign drafts",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleArchive(assetId: string) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/campaign/assets/${assetId}/archive`, { method: "POST" });
      if (!response.ok) throw new Error(`Archive failed (${response.status})`);
      if (selectedId === assetId) resetForm();
      await loadAssets();
    } catch (archiveError) {
      setError(archiveError instanceof Error ? archiveError.message : "Unable to archive asset");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="dashboard-panel campaign-studio-panel">
      <div className="dashboard-panel-header">
        <div>
          <h2>Campaign Studio</h2>
          <p className="dashboard-panel-copy">
            Store and manage compliant marketing assets. Draft only — no publishing, sending, or ad
            launches in this phase.
          </p>
        </div>
        <button type="button" className="dashboard-btn" onClick={() => resetForm()}>
          New asset
        </button>
      </div>

      {error ? <p className="dashboard-error">{error}</p> : null}

      <div className="campaign-studio-filters">
        <label>
          Scope
          <select value={scope} onChange={(event) => setScope(event.target.value as "org" | "rep")}>
            <option value="org">Organization</option>
            <option value="rep">This rep</option>
          </select>
        </label>
        <label>
          Status
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">Active (non-archived)</option>
            {CAMPAIGN_COMPLIANCE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
        <label>
          Type
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="">All types</option>
            {CAMPAIGN_ASSET_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="campaign-studio-generation">
        <h3>Generate compliant drafts</h3>
        <p className="dashboard-panel-copy">
          Generated copy is saved with <strong>needs_review</strong> status. Drafts require human
          review before any future export, approval, publishing, SMS/email sending, or ad launch.
        </p>
        {generationNotice ? <p className="campaign-studio-notice">{generationNotice}</p> : null}
        {generationError ? (
          <p className="dashboard-error campaign-studio-generation-error" role="alert">
            {generationError}
          </p>
        ) : null}
        <div className="campaign-studio-generation-grid">
          <label htmlFor="campaign-generation-goal">
            Content goal
            <input
              id="campaign-generation-goal"
              value={generationForm.goal}
              onChange={(event) =>
                setGenerationForm((current) => ({ ...current, goal: event.target.value }))
              }
              placeholder="e.g. Introduce the funnel to warm leads"
            />
          </label>
          <label htmlFor="campaign-generation-tone">
            Tone
            <input
              id="campaign-generation-tone"
              value={generationForm.tone}
              onChange={(event) =>
                setGenerationForm((current) => ({ ...current, tone: event.target.value }))
              }
            />
          </label>
          <label htmlFor="campaign-generation-audience">
            Generation audience
            <input
              id="campaign-generation-audience"
              value={generationForm.audience}
              onChange={(event) =>
                setGenerationForm((current) => ({ ...current, audience: event.target.value }))
              }
            />
          </label>
          <label htmlFor="campaign-generation-asset-type">
            Generation asset type
            <select
              id="campaign-generation-asset-type"
              value={generationForm.assetType}
              onChange={(event) =>
                setGenerationForm((current) => ({
                  ...current,
                  assetType: event.target.value as CampaignGenerationAssetType,
                }))
              }
            >
              {GENERATION_ASSET_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor="campaign-generation-variant-count">
            Variant count
            <input
              id="campaign-generation-variant-count"
              type="number"
              min={1}
              max={MAX_CAMPAIGN_GENERATION_VARIANTS}
              value={generationForm.variantCount}
              onChange={(event) =>
                setGenerationForm((current) => ({
                  ...current,
                  variantCount: Number(event.target.value) || 1,
                }))
              }
            />
          </label>
        </div>
        <div className="campaign-studio-actions">
          <button
            type="button"
            className="dashboard-btn dashboard-btn-primary"
            disabled={generating || !generationForm.goal.trim()}
            onClick={() => void handleGenerate()}
          >
            {generating ? "Generating…" : "Generate drafts"}
          </button>
        </div>
      </div>

      <div className="campaign-studio-grid">
        <div className="campaign-studio-list">
          {loading ? (
            <div className="dashboard-loading">Loading campaign assets…</div>
          ) : assets.length === 0 ? (
            <p className="dashboard-empty">No campaign assets yet.</p>
          ) : (
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Rep</th>
                  <th>Updated</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {assets.map((asset) => (
                  <tr key={asset.id}>
                    <td>{asset.title}</td>
                    <td>{asset.assetType}</td>
                    <td className={statusClass(asset.complianceStatus)}>{asset.complianceStatus}</td>
                    <td>{asset.repDisplayName}</td>
                    <td>{new Date(asset.updatedAt).toLocaleString()}</td>
                    <td>
                      <button
                        type="button"
                        className="dashboard-btn"
                        onClick={() => startEdit(asset)}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="campaign-studio-editor">
          <h3>{selected ? "Edit asset" : "Create asset"}</h3>
          <label>
            Title
            <input
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
            />
          </label>
          <label>
            Asset type
            <select
              value={form.assetType}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  assetType: event.target.value as CampaignAssetType,
                }))
              }
            >
              {CAMPAIGN_ASSET_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label>
            Compliance status
            <select
              value={form.complianceStatus}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  complianceStatus: event.target.value as CampaignComplianceStatus,
                }))
              }
              disabled={selected?.complianceStatus === "archived"}
            >
              {EDITABLE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <label>
            Target audience
            <input
              value={form.targetAudience}
              onChange={(event) =>
                setForm((current) => ({ ...current, targetAudience: event.target.value }))
              }
            />
          </label>
          <label>
            Funnel / rep context
            <input
              value={form.funnelSlug}
              onChange={(event) =>
                setForm((current) => ({ ...current, funnelSlug: event.target.value }))
              }
            />
          </label>
          <label>
            Content
            <textarea
              rows={8}
              value={form.content}
              onChange={(event) =>
                setForm((current) => ({ ...current, content: event.target.value }))
              }
            />
          </label>
          <div className="campaign-studio-actions">
            <button
              type="button"
              className="dashboard-btn dashboard-btn-primary"
              disabled={saving || !form.title.trim() || !form.content.trim()}
              onClick={() => void handleSave()}
            >
              {saving ? "Saving…" : selected ? "Save changes" : "Create asset"}
            </button>
            {selected && selected.complianceStatus !== "archived" ? (
              <button
                type="button"
                className="dashboard-btn"
                disabled={saving}
                onClick={() => void handleArchive(selected.id)}
              >
                Archive
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
