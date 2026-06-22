import { describe, expect, it } from "vitest";
import { normalizeRepSlug } from "@/lib/rep";

describe("normalizeRepSlug", () => {
  it("lowercases and trims slugs", () => {
    expect(normalizeRepSlug("  Benjamin-Smokovich  ")).toBe("benjamin-smokovich");
  });

  it("returns null for empty slugs", () => {
    expect(normalizeRepSlug("")).toBeNull();
    expect(normalizeRepSlug("   ")).toBeNull();
  });
});
