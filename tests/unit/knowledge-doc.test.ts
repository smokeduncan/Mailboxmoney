import { describe, expect, it } from "vitest";
import {
  KNOWLEDGE_DOC_MAX_BYTES,
  getSupportedKnowledgeFileExtension,
  normalizeKnowledgeDocCategory,
  sanitizeKnowledgeContent,
  titleFromFilename,
  validateCreateKnowledgeDocInput,
  validateKnowledgeUploadFile,
} from "@/lib/knowledge-doc";

describe("normalizeKnowledgeDocCategory", () => {
  it("accepts compliance-first categories", () => {
    expect(normalizeKnowledgeDocCategory("product")).toBe("product");
    expect(normalizeKnowledgeDocCategory(" FAQ ")).toBe("faq");
    expect(normalizeKnowledgeDocCategory("rebuttal")).toBe("rebuttal");
  });

  it("rejects unknown categories", () => {
    expect(normalizeKnowledgeDocCategory("marketing")).toBeNull();
  });
});

describe("getSupportedKnowledgeFileExtension", () => {
  it("accepts txt and md extensions", () => {
    expect(getSupportedKnowledgeFileExtension("product-faq.md")).toBe(".md");
    expect(getSupportedKnowledgeFileExtension("notes.TXT")).toBe(".txt");
  });

  it("rejects unsupported extensions", () => {
    expect(getSupportedKnowledgeFileExtension("payload.pdf")).toBeNull();
    expect(getSupportedKnowledgeFileExtension("no-extension")).toBeNull();
  });
});

describe("sanitizeKnowledgeContent", () => {
  it("removes null bytes and normalizes line endings", () => {
    expect(sanitizeKnowledgeContent("\uFEFFline one\r\nline two\0")).toBe("line one\nline two");
  });
});

describe("validateKnowledgeUploadFile", () => {
  it("rejects unsupported file types", () => {
    const result = validateKnowledgeUploadFile({
      filename: "claims.pdf",
      bytes: Buffer.from("pdf"),
    });

    expect(result?.code).toBe("unsupported_file_type");
  });

  it("rejects empty uploads", () => {
    const result = validateKnowledgeUploadFile({
      filename: "notes.txt",
      bytes: Buffer.alloc(0),
    });

    expect(result?.code).toBe("invalid_file");
  });

  it("rejects oversized files", () => {
    const result = validateKnowledgeUploadFile({
      filename: "large.md",
      bytes: Buffer.alloc(KNOWLEDGE_DOC_MAX_BYTES + 1, 65),
    });

    expect(result?.code).toBe("file_too_large");
  });
});

describe("validateCreateKnowledgeDocInput", () => {
  it("accepts valid manual entries", () => {
    expect(
      validateCreateKnowledgeDocInput({
        title: "Income disclaimer",
        category: "disclaimer",
        content: "Results vary. No earnings are guaranteed.",
        source: "compliance/disclaimer.md",
      }),
    ).toBeNull();
  });

  it("rejects empty content", () => {
    const result = validateCreateKnowledgeDocInput({
      title: "Empty",
      category: "faq",
      content: "   ",
      source: "manual-entry",
    });

    expect(result?.code).toBe("invalid_content");
  });
});

describe("titleFromFilename", () => {
  it("derives a title from supported filenames", () => {
    expect(titleFromFilename("product-overview.md")).toBe("product-overview");
    expect(titleFromFilename("C:\\vault\\faq.txt")).toBe("faq");
  });
});
