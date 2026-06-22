"use client";

import type { RebuttalPanelItem } from "@/lib/dashboard/panels";

type RebuttalLibraryPanelProps = {
  items: RebuttalPanelItem[];
  loading: boolean;
};

export function RebuttalLibraryPanel({ items, loading }: RebuttalLibraryPanelProps) {
  if (loading) {
    return (
      <section className="dashboard-panel">
        <h2>Rebuttal library</h2>
        <div className="dashboard-loading">Loading rebuttals…</div>
      </section>
    );
  }

  return (
    <section className="dashboard-panel">
      <h2>Rebuttal library</h2>
      {items.length === 0 ? (
        <p className="dashboard-empty">No rebuttals seeded yet. Run `npm run db:seed`.</p>
      ) : (
        items.map((item) => (
          <article key={item.id} className="dashboard-rebuttal-item">
            <h3>
              {item.title} · {item.usageCount} uses
            </h3>
            <div className="dashboard-rebuttal-tags">
              {item.tags.slice(0, 6).map((tag) => (
                <span key={tag} className="dashboard-tag">
                  {tag}
                </span>
              ))}
            </div>
            <p className="dashboard-rebuttal-script">{item.script}</p>
          </article>
        ))
      )}
    </section>
  );
}
