"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { ConversionType } from "@prisma/client";
import { ChevronLogo } from "@/components/marketing/ChevronLogo";
import { ConversionActions } from "./ConversionActions";
import { MessageBubble } from "./MessageBubble";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  createdAt: string;
};

type ChatSessionResponse = {
  sessionId: string;
  repSlug: string;
  intent: string | null;
  suggestedConversion: ConversionType | null;
  messages: ChatMessage[];
};

type ChatWindowProps = {
  repSlug: string;
  repDisplayName: string;
};

function sessionStorageKey(repSlug: string) {
  return `rankhackers-chat:${repSlug}`;
}

export function ChatWindow({ repSlug, repDisplayName }: ChatWindowProps) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [suggestedConversion, setSuggestedConversion] = useState<ConversionType | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const applySession = useCallback((session: ChatSessionResponse) => {
    setSessionId(session.sessionId);
    setSuggestedConversion(session.suggestedConversion);
    setMessages(session.messages);
    window.sessionStorage.setItem(sessionStorageKey(repSlug), session.sessionId);
  }, [repSlug]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      setLoading(true);
      setError(null);

      const storedSessionId = window.sessionStorage.getItem(sessionStorageKey(repSlug));

      try {
        if (storedSessionId) {
          const resumeResponse = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "resume",
              repSlug,
              sessionId: storedSessionId,
            }),
          });

          if (resumeResponse.ok) {
            const session = (await resumeResponse.json()) as ChatSessionResponse;
            if (!cancelled) {
              applySession(session);
              return;
            }
          } else {
            window.sessionStorage.removeItem(sessionStorageKey(repSlug));
          }
        }

        const startResponse = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "start", repSlug }),
        });

        if (!startResponse.ok) {
          throw new Error("Unable to start chat session");
        }

        const session = (await startResponse.json()) as ChatSessionResponse;
        if (!cancelled) {
          applySession(session);
        }
      } catch {
        if (!cancelled) {
          setError("Chat is temporarily unavailable. Please refresh and try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    bootstrap();

    return () => {
      cancelled = true;
    };
  }, [applySession, repSlug]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const message = draft.trim();
    if (!message || !sessionId || sending) return;

    setSending(true);
    setError(null);
    setDraft("");

    const optimisticUserId = `optimistic-user-${Date.now()}`;
    const optimisticAssistantId = `optimistic-assistant-${Date.now()}`;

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
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "message",
          repSlug,
          sessionId,
          message,
          stream: true,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error("Message failed");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let completed = false;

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
            | { type: "complete"; session: ChatSessionResponse; mode: string }
            | { type: "error"; error: string };

          if (payload.type === "token") {
            setMessages((current) =>
              current.map((item) =>
                item.id === optimisticAssistantId
                  ? { ...item, content: item.content + payload.value }
                  : item,
              ),
            );
          }

          if (payload.type === "complete") {
            applySession(payload.session);
            completed = true;
          }

          if (payload.type === "error") {
            throw new Error(payload.error);
          }
        }
      }

      if (!completed) {
        throw new Error("Chat stream ended early");
      }
    } catch {
      setMessages((current) =>
        current.filter((item) => item.id !== optimisticUserId && item.id !== optimisticAssistantId),
      );
      setDraft(message);
      setError("Message didn't send. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="funnel-chat" aria-label="AI chat">
      <div className="phone funnel-phone">
        <div className="phone-inner">
          <div className="phone-top">
            <ChevronLogo />
            <span className="t">Rank Assistant</span>
            <span className="live">● LIVE</span>
          </div>

          <div className="chat funnel-chat-messages" aria-live="polite">
            {loading ? (
              <div className="funnel-chat-status">Connecting to {repDisplayName}&apos;s assistant…</div>
            ) : (
              messages.map((message) => (
                <MessageBubble key={message.id} role={message.role} content={message.content} />
              ))
            )}
            {sending ? (
              messages[messages.length - 1]?.role === "assistant" &&
              messages[messages.length - 1]?.content ? null : (
                <div className="typing" aria-label="Assistant is typing">
                  <i />
                  <i />
                  <i />
                </div>
              )
            ) : null}
            <div ref={chatEndRef} />
          </div>

          <ConversionActions
            sessionId={sessionId ?? ""}
            repSlug={repSlug}
            suggestedConversion={suggestedConversion}
            visible={Boolean(sessionId && !loading && messages.length >= 2)}
          />

          <form className="funnel-chat-input" aria-label="Send a message" onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder="Type a message…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={loading || sending || !sessionId}
              aria-describedby={error ? "funnel-chat-error" : undefined}
            />
            <button type="submit" disabled={loading || sending || !sessionId || !draft.trim()}>
              Send
            </button>
          </form>

          {error ? (
            <p id="funnel-chat-error" className="funnel-chat-note funnel-chat-error" role="alert">
              {error}
            </p>
          ) : (
            <p className="funnel-chat-note">
              Grounded on approved knowledge only. No income or health guarantees.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
