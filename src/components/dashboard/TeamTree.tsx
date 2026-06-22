"use client";

import { useState } from "react";
import type { TeamTreeNode } from "@/lib/dashboard/tree";

function formatNodeMeta(metrics: TeamTreeNode["metrics"]): string {
  if (metrics.signups > 0) return `${metrics.signups} signups`;
  if (metrics.volume > 0) return `$${Math.round(metrics.volume).toLocaleString()} vol`;
  if (metrics.leads > 0) return `${metrics.leads} leads`;
  return "$0 vol";
}

function TreeNodeView({ node, depth = 0 }: { node: TeamTreeNode; depth?: number }) {
  const [expanded, setExpanded] = useState(depth < 1);
  const hasChildren = node.children.length > 0;

  return (
    <div>
      <div className="dashboard-tree-node">
        {hasChildren ? (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse leg" : "Expand leg"}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "▾" : "▸"}
          </button>
        ) : (
          <span aria-hidden="true" style={{ width: 18 }} />
        )}
        <span className="dashboard-tree-dot" />
        <div style={{ flex: 1 }}>
          <b>{node.displayName}</b>
          <div style={{ color: "var(--ink-soft)", fontSize: "0.82rem" }}>{node.slug}</div>
        </div>
        <div className="dashboard-tree-meta">
          <b>{formatNodeMeta(node.metrics)}</b>
        </div>
      </div>
      {hasChildren && expanded ? (
        <div className="dashboard-tree-children">
          {node.children.map((child) => (
            <TreeNodeView key={child.userId} node={child} depth={depth + 1} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

type TeamTreeProps = {
  root: TeamTreeNode | null;
  loading: boolean;
};

export function TeamTree({ root, loading }: TeamTreeProps) {
  if (loading) {
    return <div className="dashboard-loading">Loading team tree…</div>;
  }

  if (!root) {
    return <div className="dashboard-empty">No team tree data yet.</div>;
  }

  return (
    <section className="dashboard-panel">
      <div className="dashboard-panel-head">
        <h2>Team tree</h2>
        <span className="dashboard-live">● Live</span>
      </div>
      <TreeNodeView node={root} />
    </section>
  );
}
