import { describe, expect, it } from "vitest";
import {
  KNOWLEDGE_CHUNK_MAX_CHARS,
  chunkKnowledgeContent,
} from "@/lib/knowledge-chunk";

describe("chunkKnowledgeContent", () => {
  it("returns a single chunk for short content", () => {
    expect(chunkKnowledgeContent("Short approved FAQ answer.")).toEqual([
      "Short approved FAQ answer.",
    ]);
  });

  it("splits long content into multiple chunks", () => {
    const paragraph = "Approved claim. ".repeat(120).trim();
    const chunks = chunkKnowledgeContent(paragraph);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= KNOWLEDGE_CHUNK_MAX_CHARS)).toBe(true);
  });

  it("prefers paragraph boundaries when possible", () => {
    const content = [
      "Product overview paragraph. ".repeat(18).trim(),
      "Income disclaimer paragraph. ".repeat(18).trim(),
    ].join("\n\n");

    const chunks = chunkKnowledgeContent(content);
    expect(chunks.length).toBe(2);
    expect(chunks[0]).toContain("Product overview paragraph.");
    expect(chunks[1]).toContain("Income disclaimer paragraph");
  });
});
