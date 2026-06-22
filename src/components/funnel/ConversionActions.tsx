"use client";

import { useRef, useState } from "react";
import type { ConversionType } from "@prisma/client";
import { CONVERSION_CTAS } from "@/lib/conversion-routing";

type ConversionActionsProps = {
  sessionId: string;
  repSlug: string;
  suggestedConversion: ConversionType | null;
  visible: boolean;
};

type ConversionResponse = {
  message: string;
  redirectUrl: string | null;
  type: ConversionType;
};

type PendingConversion = {
  sessionId: string;
  type: ConversionType;
};

type SubmittedConversionState = {
  sessionId: string;
  types: ConversionType[];
};

export function ConversionActions({
  sessionId,
  repSlug,
  suggestedConversion,
  visible,
}: ConversionActionsProps) {
  const [pendingConversion, setPendingConversion] = useState<PendingConversion | null>(null);
  const [submittedState, setSubmittedState] = useState<SubmittedConversionState>({
    sessionId: "",
    types: [],
  });
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef<PendingConversion | null>(null);
  const submittedTypesRef = useRef<{
    sessionId: string;
    types: Set<ConversionType>;
  }>({ sessionId: "", types: new Set() });

  if (!visible) return null;

  const pendingType = pendingConversion?.sessionId === sessionId ? pendingConversion.type : null;
  const submittedTypes = submittedState.sessionId === sessionId ? submittedState.types : [];

  function submittedTypesForSession() {
    if (submittedTypesRef.current.sessionId !== sessionId) {
      submittedTypesRef.current = { sessionId, types: new Set() };
    }

    return submittedTypesRef.current.types;
  }

  function markSubmitted(type: ConversionType) {
    const submittedSet = submittedTypesForSession();
    submittedSet.add(type);
    setSubmittedState((current) => {
      const currentTypes = current.sessionId === sessionId ? current.types : [];
      return {
        sessionId,
        types: currentTypes.includes(type) ? currentTypes : [...currentTypes, type],
      };
    });
  }

  async function handleConversion(type: ConversionType) {
    if (!sessionId) {
      setError("Chat session is still loading. Try again in a moment.");
      return;
    }

    if (inFlightRef.current?.sessionId === sessionId || submittedTypesForSession().has(type)) {
      return;
    }

    inFlightRef.current = { sessionId, type };
    setPendingConversion({ sessionId, type });
    setError(null);
    setFeedback(null);

    try {
      const response = await fetch("/api/conversions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, repSlug, type }),
      });

      if (!response.ok) {
        throw new Error("Conversion failed");
      }

      const result = (await response.json()) as ConversionResponse;
      markSubmitted(type);
      setFeedback(result.message);

      if (result.redirectUrl) {
        window.open(result.redirectUrl, "_blank", "noopener,noreferrer");
      }
    } catch {
      setError("Could not save that action. Try again.");
    } finally {
      if (inFlightRef.current?.sessionId === sessionId && inFlightRef.current.type === type) {
        inFlightRef.current = null;
      }
      setPendingConversion(null);
    }
  }

  return (
    <div className="funnel-conversion-actions" aria-label="Next steps">
      <p className="funnel-conversion-label">Choose your next step</p>
      <div className="funnel-conversion-buttons">
        {CONVERSION_CTAS.map((cta) => (
          <button
            key={cta.type}
            type="button"
            className={`funnel-conversion-btn${suggestedConversion === cta.type ? " is-suggested" : ""}`}
            disabled={pendingType !== null || submittedTypes.includes(cta.type)}
            onClick={() => handleConversion(cta.type)}
          >
            {pendingType === cta.type
              ? "Saving…"
              : submittedTypes.includes(cta.type)
                ? "Saved"
                : cta.label}
          </button>
        ))}
      </div>
      {feedback ? (
        <p className="funnel-conversion-feedback" role="status" aria-live="polite">
          {feedback}
        </p>
      ) : null}
      {error ? (
        <p className="funnel-conversion-feedback funnel-conversion-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
