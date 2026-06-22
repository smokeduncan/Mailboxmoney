import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildGroundedChatMessages,
  buildGroundedSystemPrompt,
  produceGroundedChatTurn,
} from "@/lib/grounded-chat";
import { setChatCompletionProviderForTests } from "@/lib/openai-chat";
import * as rag from "@/lib/rag";
import * as rebuttal from "@/lib/rebuttal";

describe("buildGroundedSystemPrompt", () => {
  it("requires approved context and blocks unsupported claims", () => {
    const prompt = buildGroundedSystemPrompt({
      repDisplayName: "Sofia R.",
      intent: "business",
      approvedContext: "[disclaimer] Income disclaimer\nResults vary.",
      hasApprovedContext: true,
    });

    expect(prompt).toContain("Answer using ONLY the APPROVED CONTEXT");
    expect(prompt).toContain("Do not refuse to answer if the context covers the topic");
    expect(prompt).toContain("Never guarantee income");
    expect(prompt).toContain("Results vary.");
  });

  it("instructs refusal when no approved context is available", () => {
    const prompt = buildGroundedSystemPrompt({
      repDisplayName: "Sofia R.",
      intent: "product",
      approvedContext: "No approved knowledge sources are indexed yet.",
      hasApprovedContext: false,
    });

    expect(prompt).toContain("No approved context is available");
    expect(prompt).toContain("No approved knowledge sources are indexed yet");
  });

  it("includes matched rebuttal script instructions", () => {
    const prompt = buildGroundedSystemPrompt({
      repDisplayName: "Sofia R.",
      intent: "nurture",
      approvedContext: "[rebuttal] Price objection\nApproved facts only.",
      hasApprovedContext: true,
      matchedRebuttal: {
        id: "reb-1",
        title: "Objection: too expensive",
        tags: ["expensive"],
        script: "I hear you — price matters.",
        complianceNote: "Do not promise ROI.",
        usageCount: 0,
        matchedTag: "expensive",
        score: 9,
      },
    });

    expect(prompt).toContain("APPROVED REBUTTAL SCRIPT");
    expect(prompt).toContain("I hear you — price matters.");
    expect(prompt).toContain("do not embellish");
  });
});

describe("buildGroundedChatMessages", () => {
  it("includes recent history before the latest user message", () => {
    const messages = buildGroundedChatMessages({
      repDisplayName: "Benjamin Smokovich",
      userMessage: "What is the income disclaimer?",
      history: [
        { role: "assistant", content: "Hello" },
        { role: "user", content: "Tell me about the business" },
      ],
      intent: "business",
      approvedContext: "Results vary.",
      hasApprovedContext: true,
    });

    expect(messages[0]?.role).toBe("system");
    expect(messages.at(-1)).toEqual({
      role: "user",
      content: "What is the income disclaimer?",
    });
    expect(messages.some((message) => message.content === "Tell me about the business")).toBe(true);
  });
});

describe("produceGroundedChatTurn", () => {
  afterEach(() => {
    setChatCompletionProviderForTests(null);
    vi.restoreAllMocks();
  });

  it("uses the chat provider when approved context is indexed", async () => {
    vi.spyOn(rag, "retrieveContext").mockResolvedValue({
      ok: true,
      context: "[disclaimer] Income disclaimer\nResults vary.",
      chunks: [
        {
          id: "chunk-1",
          docId: "doc-1",
          docTitle: "Income disclaimer",
          category: "disclaimer",
          content: "Results vary.",
          score: 0.9,
        },
      ],
      fallback: null,
    });

    setChatCompletionProviderForTests(async () => {
      return "From approved docs: results vary and no income is guaranteed.";
    });

    const result = await produceGroundedChatTurn({
      repDisplayName: "Benjamin Smokovich",
      userMessage: "Is income guaranteed?",
      history: [],
      intent: "business",
    });

    expect(result.mode).toBe("grounded");
    expect(result.intent).toBe("business");
    expect(result.content).toContain("results vary");
  });

  it("uses intent-aware placeholder when nothing is indexed", async () => {
    vi.spyOn(rag, "retrieveContext").mockResolvedValue({
      ok: false,
      context: rag.EMPTY_KNOWLEDGE_FALLBACK,
      chunks: [],
      fallback: rag.EMPTY_KNOWLEDGE_FALLBACK,
    });

    setChatCompletionProviderForTests(async () => {
      return "This should not be used when the knowledge index is empty.";
    });

    const result = await produceGroundedChatTurn({
      repDisplayName: "Benjamin Smokovich",
      userMessage: "Can I make six figures?",
      history: [],
      intent: "business",
    });

    expect(result.mode).toBe("placeholder");
    expect(result.content).toMatch(/results vary/i);
    expect(result.content).not.toContain("This should not be used");
  });

  it("falls back to placeholder when chat completion fails", async () => {
    vi.spyOn(rag, "retrieveContext").mockResolvedValue({
      ok: true,
      context: "[faq] FAQ\nAnswer from docs.",
      chunks: [
        {
          id: "chunk-1",
          docId: "doc-1",
          docTitle: "FAQ",
          category: "faq",
          content: "Answer from docs.",
          score: 0.8,
        },
      ],
      fallback: null,
    });

    setChatCompletionProviderForTests(async () => null);

    const result = await produceGroundedChatTurn({
      repDisplayName: "Benjamin Smokovich",
      userMessage: "Can I make six figures?",
      history: [],
      intent: "business",
    });

    expect(result.mode).toBe("placeholder");
    expect(result.content).toMatch(/results vary/i);
  });

  it("returns approved rebuttal script when indexed context is empty", async () => {
    vi.spyOn(rag, "retrieveContext").mockResolvedValue({
      ok: false,
      context: rag.EMPTY_KNOWLEDGE_FALLBACK,
      chunks: [],
      fallback: rag.EMPTY_KNOWLEDGE_FALLBACK,
    });

    vi.spyOn(rebuttal, "matchRebuttal").mockResolvedValue({
      matched: true,
      rebuttal: {
        id: "reb-1",
        title: "Objection: scam or pyramid",
        tags: ["scam"],
        script: "That's a fair question — you should never join anything that feels shady.",
        complianceNote: null,
        usageCount: 0,
        matchedTag: "scam",
        score: 4,
      },
    });

    vi.spyOn(rebuttal, "incrementRebuttalUsage").mockResolvedValue(1);

    const result = await produceGroundedChatTurn({
      repDisplayName: "Benjamin Smokovich",
      userMessage: "Is this a scam?",
      history: [],
      intent: "nurture",
    });

    expect(result.mode).toBe("placeholder");
    expect(result.content).toContain("fair question");
    expect(rebuttal.incrementRebuttalUsage).toHaveBeenCalledWith("reb-1");
  });
});
