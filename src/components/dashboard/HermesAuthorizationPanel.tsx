"use client";

import { useCallback, useEffect, useState } from "react";
import { HERMES_ACTION_CATALOG } from "@/lib/hermes/actions";
import type { HermesActionLevel, HermesAuthorizationManifest } from "@/lib/hermes/types";
import { HERMES_ACTION_LEVELS } from "@/lib/hermes/types";

type HermesAuthorizationPanelProps = {
  loading?: boolean;
};

const CATEGORY_LABELS: Record<string, string> = {
  observe: "Observe",
  draft: "Draft",
  recommend: "Recommend",
  execute: "Execute (limited)",
  sensitive: "Approval required",
  forbidden: "Forbidden",
};

export function HermesAuthorizationPanel({ loading: parentLoading }: HermesAuthorizationPanelProps) {
  const [manifest, setManifest] = useState<HermesAuthorizationManifest | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [revocationReason, setRevocationReason] = useState("");

  const loadManifest = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/hermes/authorization");
      if (!response.ok) {
        throw new Error("Unable to load Hermes authorization.");
      }

      const data = (await response.json()) as {
        manifest: HermesAuthorizationManifest;
        canManage: boolean;
      };

      setManifest(data.manifest);
      setCanManage(data.canManage);
      setRevocationReason(data.manifest.revocationReason ?? "");
    } catch {
      setError("Unable to load Hermes authorization manifest.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadManifest();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadManifest]);

  async function saveManifest(input: Record<string, unknown>) {
    if (!canManage) return;

    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/hermes/authorization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      const data = (await response.json()) as {
        manifest?: HermesAuthorizationManifest;
        error?: string;
        details?: Array<{ field: string; message: string }>;
      };

      if (!response.ok) {
        const detailText = data.details?.map((item) => item.message).join(" ");
        setError(detailText || data.error || "Save failed.");
        return;
      }

      if (data.manifest) {
        setManifest(data.manifest);
        setRevocationReason(data.manifest.revocationReason ?? "");
      }

      setMessage("Hermes authorization updated.");
    } catch {
      setError("Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function updateActionLevel(actionKey: string, level: HermesActionLevel) {
    if (!manifest) return;
    await saveManifest({
      allowedActions: {
        [actionKey]: level,
      },
    });
  }

  async function updateLimit(field: keyof HermesAuthorizationManifest["limits"], value: number) {
    await saveManifest({
      limits: {
        [field]: value,
      },
    });
  }

  async function toggleCompliance(field: keyof HermesAuthorizationManifest["complianceSettings"]) {
    if (!manifest) return;
    await saveManifest({
      complianceSettings: {
        [field]: !manifest.complianceSettings[field],
      },
    });
  }

  async function toggleNasIntegration() {
    if (!manifest) return;
    const enabled = !manifest.integrationPermissions.nas.enabled;
    await saveManifest({
      integrationPermissions: {
        nas: {
          enabled,
          level: enabled ? "observe" : "observe",
        },
      },
    });
  }

  async function handleRevocationToggle() {
    if (!manifest) return;

    if (manifest.isRevoked) {
      await saveManifest({ revoked: false });
      return;
    }

    await saveManifest({
      revoked: true,
      revocationReason: revocationReason.trim() || "Revoked by owner.",
    });
  }

  if (loading || parentLoading) {
    return (
      <section className="dashboard-panel hermes-auth-panel">
        <h2>Hermes authorization</h2>
        <div className="dashboard-loading">Loading authorization manifest…</div>
      </section>
    );
  }

  if (!manifest) {
    return (
      <section className="dashboard-panel hermes-auth-panel">
        <h2>Hermes authorization</h2>
        <p className="dashboard-empty">{error ?? "No authorization manifest available."}</p>
      </section>
    );
  }

  const groupedActions = HERMES_ACTION_CATALOG.reduce<Record<string, typeof HERMES_ACTION_CATALOG>>(
    (groups, action) => {
      const bucket = groups[action.category] ?? [];
      bucket.push(action);
      groups[action.category] = bucket;
      return groups;
    },
    {},
  );

  return (
    <section className="dashboard-panel hermes-auth-panel">
      <div className="dashboard-panel-head">
        <div>
          <h2>Hermes authorization</h2>
          <p className="crm-subtle">
            Owner: {manifest.ownerName} · Updated {new Date(manifest.updatedAt).toLocaleString()}
          </p>
        </div>
        <button type="button" className="dashboard-btn" onClick={() => void loadManifest()}>
          Refresh
        </button>
      </div>

      {error ? <p className="login-error">{error}</p> : null}
      {message ? <p className="hermes-auth-success">{message}</p> : null}

      <div className="hermes-auth-status-row">
        <span className={`dashboard-tag ${manifest.isRevoked ? "hermes-tag-revoked" : "hermes-tag-active"}`}>
          {manifest.isRevoked ? "Revoked" : "Active"}
        </span>
        <span className="dashboard-tag">
          Execution: {manifest.executionEnabled ? "enabled" : "disabled"}
        </span>
        {!canManage ? (
          <span className="crm-subtle">Read-only — only the org owner can edit this manifest.</span>
        ) : null}
      </div>

      {canManage ? (
        <div className="hermes-revocation-box">
          <label htmlFor="hermes-revocation-reason">Revocation reason</label>
          <input
            id="hermes-revocation-reason"
            type="text"
            value={revocationReason}
            onChange={(event) => setRevocationReason(event.target.value)}
            placeholder="Reason recorded when Hermes is revoked"
            disabled={manifest.isRevoked}
          />
          <button
            type="button"
            className={`dashboard-btn ${manifest.isRevoked ? "" : "hermes-btn-danger"}`}
            disabled={saving}
            onClick={() => void handleRevocationToggle()}
          >
            {manifest.isRevoked ? "Restore Hermes" : "Revoke Hermes"}
          </button>
        </div>
      ) : null}

      <div className="hermes-auth-grid">
        <div className="hermes-auth-card">
          <h3>Limits</h3>
          <div className="hermes-limit-list">
            {(
              [
                ["maxDailyOutboundMessages", "Daily outbound messages"],
                ["maxDailyAiCalls", "Daily AI calls"],
                ["maxDailyAdSpendUsd", "Daily ad spend (USD)"],
                ["maxBulkOutreachRecipients", "Bulk outreach recipients"],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="hermes-limit-item">
                <span>{label}</span>
                <input
                  type="number"
                  min={0}
                  value={manifest.limits[field]}
                  disabled={!canManage || saving}
                  onChange={(event) => void updateLimit(field, Number(event.target.value))}
                />
              </label>
            ))}
          </div>
        </div>

        <div className="hermes-auth-card">
          <h3>Compliance</h3>
          <ul className="hermes-toggle-list">
            {(
              [
                ["requireLeadConsent", "Require lead consent before outreach"],
                ["blockUnsupportedClaims", "Block unsupported claims"],
                ["blockGenealogyChanges", "Block genealogy changes"],
                ["draftOnlyWhenUncertain", "Draft only when uncertain"],
              ] as const
            ).map(([field, label]) => (
              <li key={field}>
                <label>
                  <input
                    type="checkbox"
                    checked={manifest.complianceSettings[field]}
                    disabled={!canManage || saving}
                    onChange={() => void toggleCompliance(field)}
                  />
                  {label}
                </label>
              </li>
            ))}
          </ul>
        </div>

        <div className="hermes-auth-card">
          <h3>Integrations</h3>
          <label className="hermes-toggle-list">
            <input
              type="checkbox"
              checked={manifest.integrationPermissions.nas.enabled}
              disabled={!canManage || saving}
              onChange={() => void toggleNasIntegration()}
            />
            Nas connector enabled ({manifest.integrationPermissions.nas.level})
          </label>
        </div>
      </div>

      {Object.entries(groupedActions).map(([category, actions]) => (
        <div key={category} className="hermes-action-group">
          <h3>{CATEGORY_LABELS[category] ?? category}</h3>
          <table className="dashboard-table hermes-action-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Level</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {actions.map((action) => (
                <tr key={action.key}>
                  <td>{action.label}</td>
                  <td>
                    {canManage && !action.locked ? (
                      <select
                        value={manifest.allowedActions[action.key]}
                        disabled={saving}
                        onChange={(event) =>
                          void updateActionLevel(action.key, event.target.value as HermesActionLevel)
                        }
                        aria-label={`Level for ${action.label}`}
                      >
                        {HERMES_ACTION_LEVELS.map((level) => (
                          <option key={level} value={level}>
                            {level}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className={`hermes-level hermes-level-${manifest.allowedActions[action.key]}`}>
                        {manifest.allowedActions[action.key]}
                      </span>
                    )}
                  </td>
                  <td className="crm-subtle">{action.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
