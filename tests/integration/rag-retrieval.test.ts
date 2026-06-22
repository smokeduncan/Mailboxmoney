/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EMBEDDING_DIMENSIONS, setEmbeddingProviderForTests } from "@/lib/embeddings";
import { syncKnowledgeDocChunks } from "@/lib/knowledge-chunk";
import { retrieveContext } from "@/lib/rag";
import { env } from "@/lib/env";
import { prisma } from "@/lib/db";

const hasDatabase = Boolean(env.databaseUrl);
const createdDocIds: string[] = [];

function axisVector(index: number): number[] {
  const vector = Array(EMBEDDING_DIMENSIONS).fill(0);
  vector[index] = 1;
  return vector;
}

function testEmbeddingProvider(texts: string[]): Promise<number[][]> {
  return Promise.resolve(
    texts.map((text) => {
      const lower = text.toLowerCase();
      if (lower.includes("income") || lower.includes("guarantee") || lower.includes("disclaimer")) {
        return axisVector(0);
      }
      if (lower.includes("ingredient") || lower.includes("formula") || lower.includes("product")) {
        return axisVector(1);
      }
      return axisVector(2);
    }),
  );
}

async function seedKnowledgeDoc(input: {
  title: string;
  category: "product" | "disclaimer";
  content: string;
  source: string;
}) {
  const doc = await prisma.knowledgeDoc.create({
    data: input,
  });
  createdDocIds.push(doc.id);

  const syncResult = await syncKnowledgeDocChunks(doc.id);
  expect(syncResult.ok).toBe(true);

  return doc;
}

async function cleanupCreatedDocs() {
  if (createdDocIds.length === 0) return;
  await prisma.knowledgeDoc.deleteMany({ where: { id: { in: createdDocIds } } });
  createdDocIds.length = 0;
}

describe.skipIf(!hasDatabase)("retrieveContext", () => {
  beforeAll(() => {
    setEmbeddingProviderForTests(testEmbeddingProvider);
  });

  afterAll(async () => {
    setEmbeddingProviderForTests(null);
    await cleanupCreatedDocs();
  });

  it("retrieves the most relevant chunk for similar queries", async () => {
    await seedKnowledgeDoc({
      title: "Income disclaimer",
      category: "disclaimer",
      content: "Results vary. No income is guaranteed for any representative.",
      source: "compliance/income-disclaimer.md",
    });

    await seedKnowledgeDoc({
      title: "Product ingredients",
      category: "product",
      content: "Key ingredients include adaptogens and essential minerals.",
      source: "product/ingredients.md",
    });

    const result = await retrieveContext("Is income guaranteed?", 3);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.chunks.length).toBeGreaterThan(0);
    expect(result.chunks[0]?.category).toBe("disclaimer");
    expect(result.context).toContain("No income is guaranteed");
  });

  it("respects the retrieval limit", async () => {
    const result = await retrieveContext("product ingredients and income guarantee", 1);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.chunks).toHaveLength(1);
  });

  it("handles embedding failures safely", async () => {
    setEmbeddingProviderForTests(async () => null);

    const result = await retrieveContext("product ingredients");

    expect(result.ok).toBe(false);
    expect(result.error).toBe("Embedding service unavailable");
    expect(result.fallback).toContain("No approved knowledge");

    setEmbeddingProviderForTests(testEmbeddingProvider);
  });
});
