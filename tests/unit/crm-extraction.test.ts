import { describe, expect, it } from "vitest";
import {
  buildConversationSummary,
  extractConversationIntelligence,
  filterAllowedExtractions,
  isSensitiveInferenceField,
} from "@/lib/crm/extraction";

describe("extractConversationIntelligence", () => {
  it("captures volunteered email and name only from user messages", () => {
    const result = extractConversationIntelligence({
      messages: [
        { role: "assistant", content: "What is your email?" },
        { role: "user", content: "My name is Sofia Martinez and my email is sofia@example.com" },
      ],
      chatIntent: "product",
    });

    expect(result.fields.some((field) => field.field === "email" && field.value === "sofia@example.com")).toBe(
      true,
    );
    expect(result.fields.some((field) => field.field === "displayName")).toBe(true);
  });

  it("detects price and scam objections", () => {
    const result = extractConversationIntelligence({
      messages: [{ role: "user", content: "This sounds like a pyramid scam and too expensive" }],
    });

    expect(result.objections).toContain("mlm_scam");
    expect(result.objections).toContain("price");
  });

  it("flags do-not-contact language and risk", () => {
    const result = extractConversationIntelligence({
      messages: [{ role: "user", content: "Stop texting me and do not contact me again" }],
    });

    expect(result.doNotContact).toBe(true);
    expect(result.riskFlags).toContain("do_not_contact");
  });

  it("does not extract protected sensitive traits", () => {
    expect(isSensitiveInferenceField("healthCondition")).toBe(true);
    expect(
      filterAllowedExtractions([
        { field: "healthCondition", value: "diabetes", confidence: 0.9, evidence: "bad" },
        { field: "email", value: "a@b.com", confidence: 0.9, evidence: "a@b.com" },
      ]),
    ).toEqual([{ field: "email", value: "a@b.com", confidence: 0.9, evidence: "a@b.com" }]);
  });

  it("builds a short conversation summary", () => {
    const summary = buildConversationSummary(
      [{ role: "user", content: "Tell me about Perga benefits" }],
      "product_buyer",
    );
    expect(summary).toContain("product buyer");
    expect(summary).toContain("Perga");
  });
});
