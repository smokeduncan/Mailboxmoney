import { describe, expect, it } from "vitest";
import { buildOpeningMessage, generatePlaceholderReply } from "@/lib/chat-responder";

describe("buildOpeningMessage", () => {
  it("personalizes the greeting with rep name", () => {
    expect(buildOpeningMessage("Sofia R.")).toContain("Sofia R.");
  });
});

describe("generatePlaceholderReply", () => {
  it("includes compliance language for business intent", () => {
    const reply = generatePlaceholderReply({
      repDisplayName: "Benjamin Smokovich",
      userMessage: "Can I make six figures?",
      intent: "business",
    });

    expect(reply.intent).toBe("business");
    expect(reply.content).toMatch(/results vary/i);
    expect(reply.content).toMatch(/no guarantee of income/i);
    expect(reply.content).not.toMatch(/six figures/i);
    expect(reply.content).toMatch(/no income, health, or product-result guarantees/i);
  });

  it("avoids product performance claims for product intent", () => {
    const reply = generatePlaceholderReply({
      repDisplayName: "Sofia R.",
      userMessage: "Will this cure my pain?",
      intent: "product",
    });

    expect(reply.content).toMatch(/approved docs/i);
    expect(reply.content).not.toMatch(/cure/i);
  });
});
