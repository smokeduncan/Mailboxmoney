import { KnowledgeAdminPanel } from "@/components/knowledge/KnowledgeAdminPanel";
import "@/styles/knowledge.css";

export const metadata = {
  title: "Knowledge Upload — Rankhackers.io",
  description: "Internal admin page for approved knowledge document uploads.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function KnowledgeAdminPage() {
  return (
    <main className="knowledge-page">
      <div className="knowledge-shell">
        <header className="knowledge-header">
          <p className="knowledge-kicker">Phase 4 · Internal</p>
          <h1>Knowledge Upload</h1>
          <p className="knowledge-lead">
            Pick a compliance category, add a `.txt` or `.md` file, then click{" "}
            <strong>Save &amp; index for RAG</strong>. That stores the doc in Postgres and builds
            embeddings for retrieval. Grounded chat wiring comes in the next feature.
          </p>
        </header>

        <KnowledgeAdminPanel />
      </div>
    </main>
  );
}
