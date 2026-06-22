"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type HermesChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  createdAt: string;
};

type HermesChatPanelProps = {
  repSlug: string;
  displayName: string;
};

function sessionStorageKey(repSlug: string) {
  return `rankhackers-hermes-chat:${repSlug}`;
}

export function HermesChatPanel({ repSlug, displayName }: HermesChatPanelProps) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<HermesChatMessage[]>([
    {
      id: "hermes-welcome",
      role: "assistant",
      content:
        `Hi ${displayName}. I am Hermes, your Rankhackers business operator. Ask about CRM follow-ups, compliant drafts, KPIs, or next steps.`,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const stored = window.sessionStorage.getItem(sessionStorageKey(repSlug));
      if (stored) {
        setSessionId(stored);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [repSlug]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const message = draft.trim();
    if (!message || sending) return;

    setSending(true);
    setError(null);
    setNotice(null);
    setDraft("");

    const optimisticUserId = `hermes-user-${Date.now()}`;
    const optimisticAssistantId = `hermes-assistant-${Date.now()}`;

    setMessages((current) => [
      ...current,
      {
        id: optimisticUserId,
        role: "user",
        content: message,
        createdAt: new Date().toISOString(),
      },
      {
        id: optimisticAssistantId,
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
      },
    ]);

    try {
      const response = await fetch("/api/hermes/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          sessionId: sessionId ?? undefined,
          stream: true,
        }),
      });

      if (!response.ok || !response.body) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "Hermes chat failed");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let completed = false;
      let resolvedSessionId = sessionId;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith("data: ")) continue;

          const payload = JSON.parse(line.slice(6)) as
            | { type: "token"; value: string }
            | { type: "complete"; sessionId: string; message: string }
            | { type: "approval"; message: string }
            | { type: "error"; error: string }
            | { type: "started"; sessionId: string };

          if (payload.type === "started" && payload.sessionId) {
            resolvedSessionId = payload.sessionId;
          }

          if (payload.type === "token") {
            setMessages((current) =>
              current.map((item) =>
                item.id === optimisticAssistantId
                  ? { ...item, content: item.content + payload.value }
                  : item,
              ),
            );
          }

          if (payload.type === "approval") {
            setNotice(payload.message);
          }

          if (payload.type === "complete") {
            resolvedSessionId = payload.sessionId;
            setMessages((current) =>
              current.map((item) =>
                item.id === optimisticAssistantId
                  ? { ...item, content: payload.message || item.content }
                  : item,
              ),
            );
            completed = true;
          }

          if (payload.type === "error") {
            throw new Error(payload.error);
          }
        }
      }

      if (!completed) {
        throw new Error("Hermes stream ended early");
      }

      if (resolvedSessionId) {
        setSessionId(resolvedSessionId);
        window.sessionStorage.setItem(sessionStorageKey(repSlug), resolvedSessionId);
      }
    } catch (caught) {
      setMessages((current) =>
        current.filter((item) => item.id !== optimisticUserId && item.id !== optimisticAssistantId),
      );
      setDraft(message);
      setError(caught instanceof Error ? caught.message : "Hermes chat failed");
    } finally {
      setSending(false);
    }
  }

  function handleResetSession() {
    window.sessionStorage.removeItem(sessionStorageKey(repSlug));
    setSessionId(null);
    setMessages([
      {
        id: "hermes-welcome",
        role: "assistant",
        content:
          `Hi ${displayName}. I am Hermes, your Rankhackers business operator. Ask about CRM follow-ups, compliant drafts, KPIs, or next steps.`,
        createdAt: new Date().toISOString(),
      },
    ]);
    setError(null);
    setNotice(null);
  }

  return (
    <section className="dashboard-panel hermes-chat-panel">
      <div className="dashboard-panel-head">
        <div>
          <h2>Hermes operator chat</h2>
          <p className="dashboard-panel-copy">
            Live agent connected to your local Hermes gateway. Drafts and recommendations follow your authorization manifest.
          </p>
        </div>
        <button type="button" className="dashboard-btn dashboard-btn-ghost" onClick={handleResetSession}>
          New session
        </button>
      </div>

      {error ? <p className="login-error">{error}</p> : null}
      {notice ? <p className="hermes-chat-notice">{notice}</p> : null}

      <div className="hermes-chat-log">
        {messages.map((item) => (
          <article
            className={item.role === "assistant" ? "hermes-chat-bubble hermes-chat-assistant" : "hermes-chat-bubble hermes-chat-user"}
            key={item.id}
          >
            <header>{item.role === "assistant" ? "Hermes" : displayName}</header>
            <p>{item.content || (sending && item.role === "assistant" ? "Thinking…" : "")}</p>
          </article>
        ))}
        <div ref={chatEndRef} />
      </div>

      <form className="hermes-chat-form" onSubmit={(event) => void handleSubmit(event)}>
        <textarea
          className="hermes-chat-input"
          disabled={sending}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask Hermes to summarize CRM, draft a follow-up, or recommend next steps…"
          rows={3}
          value={draft}
        />
        <div className="hermes-chat-actions">
          <span className="hermes-chat-status">
            {sessionId ? "Session active" : "New Hermes session"}
          </span>
          <button className="dashboard-btn" disabled={sending || !draft.trim()} type="submit">
            {sending ? "Sending…" : "Send to Hermes"}
          </button>
        </div>
      </form>
    </section>
  );
}
