import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { embedTexts, toPgVector } from "@/lib/embeddings";
import { prisma } from "@/lib/db";

export const KNOWLEDGE_CHUNK_MAX_CHARS = 900;
export const KNOWLEDGE_CHUNK_OVERLAP_CHARS = 150;

export function chunkKnowledgeContent(
  content: string,
  options?: { maxChars?: number; overlap?: number },
): string[] {
  const maxChars = options?.maxChars ?? KNOWLEDGE_CHUNK_MAX_CHARS;
  const overlap = options?.overlap ?? KNOWLEDGE_CHUNK_OVERLAP_CHARS;
  const normalized = content.trim();

  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const chunks: string[] = [];
  const paragraphs = normalized.split(/\n{2,}/);
  let current = "";

  for (const paragraph of paragraphs) {
    const piece = paragraph.trim();
    if (!piece) continue;

    if (current.length + piece.length + 2 <= maxChars) {
      current = current ? `${current}\n\n${piece}` : piece;
      continue;
    }

    if (current) {
      chunks.push(current);
      current = "";
    }

    if (piece.length <= maxChars) {
      current = piece;
      continue;
    }

    let start = 0;
    while (start < piece.length) {
      const end = Math.min(start + maxChars, piece.length);
      const slice = piece.slice(start, end).trim();
      if (slice) chunks.push(slice);

      if (end >= piece.length) break;

      const nextStart = end - overlap;
      start = nextStart > start ? nextStart : end;
    }
  }

  if (current) chunks.push(current);

  return chunks.filter(Boolean);
}

export async function deleteKnowledgeDocChunks(knowledgeDocId: string) {
  await prisma.knowledgeChunk.deleteMany({ where: { knowledgeDocId } });
}

export async function syncKnowledgeDocChunks(knowledgeDocId: string) {
  const doc = await prisma.knowledgeDoc.findUnique({ where: { id: knowledgeDocId } });
  if (!doc) {
    return { ok: false as const, error: "Knowledge doc not found" };
  }

  const chunks = chunkKnowledgeContent(doc.content);
  await deleteKnowledgeDocChunks(knowledgeDocId);

  if (chunks.length === 0) {
    return { ok: true as const, chunkCount: 0 };
  }

  const vectors = await embedTexts(chunks);
  if (!vectors) {
    return { ok: false as const, error: "Embedding service unavailable" };
  }

  const now = new Date();

  for (let index = 0; index < chunks.length; index += 1) {
    const vector = vectors[index];
    if (!vector) continue;

    await prisma.$executeRaw(
      Prisma.sql`
        INSERT INTO "KnowledgeChunk" (
          "id",
          "knowledgeDocId",
          "chunkIndex",
          "content",
          "embedding",
          "embeddedAt",
          "createdAt",
          "updatedAt"
        )
        VALUES (
          ${randomUUID()},
          ${knowledgeDocId},
          ${index},
          ${chunks[index]},
          ${toPgVector(vector)}::vector,
          ${now},
          ${now},
          ${now}
        )
      `,
    );
  }

  return { ok: true as const, chunkCount: chunks.length };
}

export async function syncAllKnowledgeEmbeddings() {
  const docs = await prisma.knowledgeDoc.findMany({
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });

  const results: Array<{
    id: string;
    title: string;
    ok: boolean;
    chunkCount?: number;
    error?: string;
  }> = [];

  for (const doc of docs) {
    const result = await syncKnowledgeDocChunks(doc.id);
    results.push({
      id: doc.id,
      title: doc.title,
      ok: result.ok,
      chunkCount: result.ok ? result.chunkCount : undefined,
      error: result.ok ? undefined : result.error,
    });
  }

  return results;
}

export async function ensureKnowledgeIndex() {
  const docCount = await prisma.knowledgeDoc.count();
  if (docCount === 0) {
    return { reindexed: 0 };
  }

  const embeddedChunkCountRows = await prisma.$queryRaw<[{ count: bigint }]>`
    SELECT COUNT(*)::bigint AS count
    FROM "KnowledgeChunk"
    WHERE "embedding" IS NOT NULL
  `;
  const embeddedChunkCount = Number(embeddedChunkCountRows[0]?.count ?? 0);
  if (embeddedChunkCount > 0) {
    return { reindexed: 0 };
  }

  const results = await syncAllKnowledgeEmbeddings();
  return { reindexed: results.filter((result) => result.ok).length };
}
