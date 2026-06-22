"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  KNOWLEDGE_DOC_CATEGORIES,
  type KnowledgeDocCategoryValue,
  type KnowledgeDocDetail,
  type KnowledgeDocSummary,
} from "@/lib/knowledge-doc";

type UploadMode = "file" | "manual";
type EmbeddingSyncResult =
  | { ok: true; chunkCount: number }
  | { ok: false; error: string };

const CATEGORY_LABELS: Record<KnowledgeDocCategoryValue, string> = {
  product: "Product",
  opportunity: "Opportunity",
  faq: "FAQ",
  disclaimer: "Disclaimer",
  rebuttal: "Rebuttal",
};

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function KnowledgeAdminPanel() {
  const [docs, setDocs] = useState<KnowledgeDocSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<KnowledgeDocDetail | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [uploadMode, setUploadMode] = useState<UploadMode>("file");
  const [category, setCategory] = useState<KnowledgeDocCategoryValue>("product");
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("manual-entry");
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const listUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (categoryFilter) params.set("category", categoryFilter);
    const query = params.toString();
    return query ? `/api/knowledge?${query}` : "/api/knowledge";
  }, [categoryFilter]);

  const loadDocs = useCallback(async () => {
    const response = await fetch(listUrl);
    const json = (await response.json()) as { docs?: KnowledgeDocSummary[]; error?: string };

    if (!response.ok) {
      throw new Error(json.error ?? "Failed to load knowledge docs");
    }

    return json.docs ?? [];
  }, [listUrl]);

  const loadSelectedDoc = useCallback(async (id: string) => {
    const response = await fetch(`/api/knowledge/${id}`);
    const json = (await response.json()) as KnowledgeDocDetail & { error?: string };

    if (!response.ok) {
      throw new Error(json.error ?? "Failed to load knowledge doc");
    }

    setSelectedDoc(json);
    setTitle(json.title);
    setCategory(json.category);
    setSource(json.source);
    setContent(json.content);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function refreshDocs() {
      try {
        const nextDocs = await loadDocs();
        if (!cancelled) {
          setDocs(nextDocs);
          setError("");
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load knowledge docs");
        }
      }
    }

    void refreshDocs();

    return () => {
      cancelled = true;
    };
  }, [loadDocs]);

  function resetForm() {
    setSelectedId(null);
    setSelectedDoc(null);
    setTitle("");
    setSource("manual-entry");
    setContent("");
    setFile(null);
    setCategory("product");
    setUploadMode("file");
    setStatus("");
    setError("");
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    setError("");

    try {
      let response: Response;

      if (uploadMode === "file") {
        if (!file) {
          setError("Choose a .txt or .md file to upload");
          return;
        }

        const formData = new FormData();
        formData.set("file", file);
        formData.set("category", category);
        if (title.trim()) formData.set("title", title.trim());

        response = await fetch("/api/knowledge", {
          method: "POST",
          body: formData,
        });
      } else {
        response = await fetch("/api/knowledge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            category,
            content,
            source,
          }),
        });
      }

      const json = (await response.json()) as {
        error?: string;
        embedding?: EmbeddingSyncResult;
      };
      if (!response.ok) {
        throw new Error(json.error ?? "Upload failed");
      }

      resetForm();
      setStatus(
        json.embedding?.ok
          ? `Knowledge doc saved and indexed (${json.embedding.chunkCount} chunks).`
          : `Knowledge doc saved, but retrieval indexing is not available yet${
              json.embedding?.error ? `: ${json.embedding.error}` : "."
            }`,
      );
      setDocs(await loadDocs());
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleEdit(id: string) {
    setBusy(true);
    setError("");
    setStatus("");

    try {
      setSelectedId(id);
      await loadSelectedDoc(id);
      setUploadMode("manual");
      setStatus("Editing selected doc.");
    } catch (editError) {
      setError(editError instanceof Error ? editError.message : "Failed to load doc");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdate(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedId) return;

    setBusy(true);
    setStatus("");
    setError("");

    try {
      const response = await fetch(`/api/knowledge/${selectedId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          content,
          source,
        }),
      });

      const json = (await response.json()) as {
        error?: string;
        embedding?: EmbeddingSyncResult;
      };
      if (!response.ok) {
        throw new Error(json.error ?? "Update failed");
      }

      setStatus(
        json.embedding?.ok
          ? `Knowledge doc updated and re-indexed (${json.embedding.chunkCount} chunks).`
          : `Knowledge doc updated, but retrieval indexing is not available yet${
              json.embedding?.error ? `: ${json.embedding.error}` : "."
            }`,
      );
      setDocs(await loadDocs());
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    setBusy(true);
    setStatus("");
    setError("");

    try {
      const response = await fetch(`/api/knowledge/${id}`, { method: "DELETE" });
      const json = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(json.error ?? "Delete failed");
      }

      if (selectedId === id) {
        resetForm();
      }

      setStatus("Knowledge doc deleted.");
      setDocs(await loadDocs());
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="knowledge-grid">
      <section className="knowledge-panel">
        <h2>{selectedId ? "Edit knowledge doc" : "Upload approved knowledge"}</h2>

        {!selectedId && (
          <div className="knowledge-actions" style={{ marginBottom: 16 }}>
            <button
              type="button"
              className={`knowledge-button ${uploadMode === "file" ? "knowledge-button-primary" : "knowledge-button-secondary"}`}
              onClick={() => setUploadMode("file")}
            >
              File upload
            </button>
            <button
              type="button"
              className={`knowledge-button ${uploadMode === "manual" ? "knowledge-button-primary" : "knowledge-button-secondary"}`}
              onClick={() => setUploadMode("manual")}
            >
              Manual entry
            </button>
          </div>
        )}

        <form onSubmit={selectedId ? handleUpdate : handleCreate}>
          <div className="knowledge-field">
            <label htmlFor="knowledge-category">Category</label>
            <select
              id="knowledge-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as KnowledgeDocCategoryValue)}
            >
              {KNOWLEDGE_DOC_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {CATEGORY_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div className="knowledge-field">
            <label htmlFor="knowledge-title">Title</label>
            <input
              id="knowledge-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={uploadMode === "file" ? "Optional — defaults to filename" : "Required"}
            />
          </div>

          {uploadMode === "file" && !selectedId ? (
            <div className="knowledge-field">
              <label htmlFor="knowledge-file">File (.txt or .md)</label>
              <input
                id="knowledge-file"
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <p className="knowledge-hint">
                {file
                  ? `Selected: ${file.name} — choose a category above, then click Save below.`
                  : "Selecting a file does not save yet. You still need to click Save & index for RAG."}
              </p>
            </div>
          ) : (
            <>
              <div className="knowledge-field">
                <label htmlFor="knowledge-source">Source</label>
                <input
                  id="knowledge-source"
                  value={source}
                  onChange={(event) => setSource(event.target.value)}
                  placeholder="manual-entry"
                />
              </div>

              <div className="knowledge-field">
                <label htmlFor="knowledge-content">Content</label>
                <textarea
                  id="knowledge-content"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  placeholder="Approved knowledge content"
                />
              </div>
            </>
          )}

          <div className="knowledge-actions">
            <button type="submit" className="knowledge-button knowledge-button-primary" disabled={busy}>
              {selectedId ? "Save changes & re-index" : "Save & index for RAG"}
            </button>
            {selectedId && (
              <button
                type="button"
                className="knowledge-button knowledge-button-secondary"
                onClick={resetForm}
                disabled={busy}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>

        {status && <p className="knowledge-status knowledge-status-success">{status}</p>}
        {error && <p className="knowledge-status knowledge-status-error">{error}</p>}
        {selectedDoc && (
          <div className="knowledge-preview" aria-label="Selected doc preview">
            {selectedDoc.content.slice(0, 600)}
            {selectedDoc.content.length > 600 ? "…" : ""}
          </div>
        )}
      </section>

      <section className="knowledge-panel">
        <h2>Stored knowledge docs</h2>

        <div className="knowledge-filter">
          <div className="knowledge-filter-row">
            <label htmlFor="knowledge-filter">Filter</label>
            <select
              id="knowledge-filter"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="">All categories</option>
              {KNOWLEDGE_DOC_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {CATEGORY_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {docs.length === 0 ? (
          <p className="knowledge-empty">No knowledge docs yet. Upload approved product, FAQ, or disclaimer content.</p>
        ) : (
          <div className="knowledge-list">
            {docs.map((doc) => (
              <article key={doc.id} className="knowledge-card">
                <div className="knowledge-card-head">
                  <div className="knowledge-card-title">{doc.title}</div>
                  <span className="knowledge-badge">{CATEGORY_LABELS[doc.category]}</span>
                </div>
                <p className="knowledge-meta">
                  Source: {doc.source} · {doc.contentLength.toLocaleString()} chars ·{" "}
                  {doc.indexedChunkCount > 0
                    ? `${doc.indexedChunkCount} chunk(s) indexed for RAG`
                    : "not indexed for RAG yet"}{" "}
                  · Updated {formatTimestamp(doc.updatedAt)}
                </p>
                <div className="knowledge-card-actions">
                  <button
                    type="button"
                    className="knowledge-button knowledge-button-secondary"
                    onClick={() => void handleEdit(doc.id)}
                    disabled={busy}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="knowledge-button knowledge-button-danger"
                    onClick={() => void handleDelete(doc.id)}
                    disabled={busy}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
