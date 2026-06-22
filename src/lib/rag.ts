import type { KnowledgeDocCategory } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { embedTexts, toPgVector } from "@/lib/embeddings";
import { ensureKnowledgeIndex } from "@/lib/knowledge-chunk";
import { prisma } from "@/lib/db";

export const DEFAULT_RETRIEVAL_LIMIT = 5;
export const MAX_RETRIEVAL_LIMIT = 10;

export const EMPTY_KNOWLEDGE_FALLBACK =
  "No approved knowledge sources are indexed yet. Do not invent product, income, or health claims.";

export type RetrievedChunk = {
  id: string;
  docId: string;
  docTitle: string;
  category: KnowledgeDocCategory;
  content: string;
  score: number;
};

export type RetrieveContextResult =
  | {
      ok: true;
      context: string;
      chunks: RetrievedChunk[];
      fallback: null;
    }
  | {
      ok: false;
      context: string;
      chunks: [];
      fallback: string;
      error?: string;
    };

type RetrievedChunkRow = {
  id: string;
  docId: string;
  docTitle: string;
  category: KnowledgeDocCategory;
  content: string;
  score: number;
};

export function normalizeRetrievalLimit(limit?: number): number {
  if (limit === undefined || Number.isNaN(limit)) return DEFAULT_RETRIEVAL_LIMIT;
  return Math.min(Math.max(Math.trunc(limit), 1), MAX_RETRIEVAL_LIMIT);
}

export function formatRetrievedContext(chunks: RetrievedChunk[]): string {
  return chunks
    .map((chunk) => `[${chunk.category}] ${chunk.docTitle}\n${chunk.content}`)
    .join("\n\n---\n\n");
}

export async function retrieveContext(
  query: string,
  limit = DEFAULT_RETRIEVAL_LIMIT,
): Promise<RetrieveContextResult> {
  const trimmedQuery = query.trim();
  const effectiveLimit = normalizeRetrievalLimit(limit);

  if (!trimmedQuery) {
    return {
      ok: false,
      context: EMPTY_KNOWLEDGE_FALLBACK,
      chunks: [],
      fallback: EMPTY_KNOWLEDGE_FALLBACK,
      error: "Query is required",
    };
  }

  await ensureKnowledgeIndex();

  const embeddedChunkCountRows = await prisma.$queryRaw<[{ count: bigint }]>`
    SELECT COUNT(*)::bigint AS count
    FROM "KnowledgeChunk"
    WHERE "embedding" IS NOT NULL
  `;
  const embeddedChunkCount = Number(embeddedChunkCountRows[0]?.count ?? 0);

  if (embeddedChunkCount === 0) {
    return {
      ok: false,
      context: EMPTY_KNOWLEDGE_FALLBACK,
      chunks: [],
      fallback: EMPTY_KNOWLEDGE_FALLBACK,
    };
  }

  const queryVectors = await embedTexts([trimmedQuery]);
  if (!queryVectors || !queryVectors[0]) {
    return {
      ok: false,
      context: EMPTY_KNOWLEDGE_FALLBACK,
      chunks: [],
      fallback: EMPTY_KNOWLEDGE_FALLBACK,
      error: "Embedding service unavailable",
    };
  }

  const rows = await prisma.$queryRaw<RetrievedChunkRow[]>(
    Prisma.sql`
      SELECT
        kc."id" AS "id",
        kd."id" AS "docId",
        kd."title" AS "docTitle",
        kd."category" AS "category",
        kc."content" AS "content",
        1 - (kc."embedding" <=> ${toPgVector(queryVectors[0])}::vector) AS "score"
      FROM "KnowledgeChunk" kc
      INNER JOIN "KnowledgeDoc" kd ON kd."id" = kc."knowledgeDocId"
      WHERE kc."embedding" IS NOT NULL
      ORDER BY kc."embedding" <=> ${toPgVector(queryVectors[0])}::vector
      LIMIT ${effectiveLimit}
    `,
  );

  if (rows.length === 0) {
    return {
      ok: false,
      context: EMPTY_KNOWLEDGE_FALLBACK,
      chunks: [],
      fallback: EMPTY_KNOWLEDGE_FALLBACK,
    };
  }

  const chunks = rows.map((row) => ({
    id: row.id,
    docId: row.docId,
    docTitle: row.docTitle,
    category: row.category,
    content: row.content,
    score: Number(row.score),
  }));

  return {
    ok: true,
    context: formatRetrievedContext(chunks),
    chunks,
    fallback: null,
  };
}
