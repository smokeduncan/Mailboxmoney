import { describe, expect, it } from "vitest";
import { classifyIntent } from "@/lib/intent";

describe("classifyIntent", () => {
  it("detects business intent", () => {
    expect(classifyIntent("I want to join and build a team")).toBe("business");
  });

  it("detects product intent for health and perga questions", () => {
    expect(classifyIntent("Tell me about the health benefits of Perga")).toBe("product");
    expect(classifyIntent("How does this help an athlete?")).toBe("product");
  });

  it("detects nurture intent", () => {
    expect(classifyIntent("I'm skeptical this isn't a scam")).toBe("nurture");
  });

  it("returns unknown for general messages", () => {
    expect(classifyIntent("Hello there")).toBe("unknown");
  });
});
