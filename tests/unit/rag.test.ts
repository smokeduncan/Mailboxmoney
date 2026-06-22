import { describe, expect, it } from "vitest";
import {
  DEFAULT_RETRIEVAL_LIMIT,
  EMPTY_KNOWLEDGE_FALLBACK,
  MAX_RETRIEVAL_LIMIT,
  formatRetrievedContext,
  normalizeRetrievalLimit,
} from "@/lib/rag";

describe("normalizeRetrievalLimit", () => {
  it("defaults invalid values to the standard limit", () => {
    expect(normalizeRetrievalLimit()).toBe(DEFAULT_RETRIEVAL_LIMIT);
    expect(normalizeRetrievalLimit(0)).toBe(1);
    expect(normalizeRetrievalLimit(99)).toBe(MAX_RETRIEVAL_LIMIT);
  });
});

describe("formatRetrievedContext", () => {
  it("formats chunks with category and title labels", () => {
    const formatted = formatRetrievedContext([
      {
        id: "chunk-1",
        docId: "doc-1",
        docTitle: "Income disclaimer",
        category: "disclaimer",
        content: "Results vary. No income is guaranteed.",
        score: 0.92,
      },
    ]);

    expect(formatted).toContain("[disclaimer] Income disclaimer");
    expect(formatted).toContain("Results vary. No income is guaranteed.");
  });
});

describe("EMPTY_KNOWLEDGE_FALLBACK", () => {
  it("warns against inventing unsupported claims", () => {
    expect(EMPTY_KNOWLEDGE_FALLBACK).toContain("No approved knowledge");
  });
});
