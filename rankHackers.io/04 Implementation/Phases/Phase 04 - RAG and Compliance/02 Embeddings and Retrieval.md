# 02 Embeddings And Retrieval

## Objective

Create the retrieval layer for grounded AI answers.

## Build Plan

- [x] Chunk uploaded docs.
- [x] Generate embeddings.
- [x] Store embeddings with pgvector.
- [x] Add `retrieveContext(query, limit)`.
- [x] Add retrieval tests with seeded content.

## Implementation

- Schema: `prisma/schema.prisma` — `KnowledgeChunk` model with pgvector embeddings; doc-level embedding removed
- Migration: `prisma/migrations/20260609022234_knowledge_chunks`
- Chunking: `src/lib/knowledge-chunk.ts` — `chunkKnowledgeContent`, `syncKnowledgeDocChunks`
- Embeddings: `src/lib/embeddings.ts` — OpenAI `text-embedding-3-small` (1536 dims)
- Retrieval: `src/lib/rag.ts` — `retrieveContext`, `EMPTY_KNOWLEDGE_FALLBACK`
- Sync hooks: `src/lib/knowledge-doc.ts` re-chunks and re-embeds on create/update
- Tests: `tests/unit/knowledge-chunk.test.ts`, `tests/unit/rag.test.ts`, `tests/integration/rag-retrieval.test.ts`

## Validation

- [x] Similar queries retrieve relevant chunks.
- [x] Empty knowledge base returns safe fallback.
- [x] Retrieval limit is respected.
- [x] Embedding failures are handled.
- [x] `npm run db:validate` passes.
- [x] `npm run db:generate` passes.
- [x] Real OpenAI embedding smoke creates chunks and retrieves the seeded disclaimer.
- [x] `npm test` passes.
- [x] `npm run lint` passes.
- [x] `npm run test:e2e` passes.
- [x] `npm run build` passes.

## Notes

- Chat is not wired to retrieval yet — that ships in [[03 Grounded Chat]].
- When `OPENAI_API_KEY` is missing, docs save but chunk sync returns `Embedding service unavailable`.
- Test suite uses an injectable embedding provider via `setEmbeddingProviderForTests`.
- `OPENAI_API_KEY` is configured locally in ignored env files; never commit or expose it.

## Done Criteria

This feature is complete when chat can retrieve relevant approved context.

## Codex Validation

- Date: 2026-06-09
- Result: Passed with real embedding/retrieval smoke.
- Real smoke: temporary disclaimer doc saved, one chunk embedded, retrieval returned the approved disclaimer context.
- Commands: `npm run db:validate`, `npm run db:generate`, `npm run db:seed`, `npm test`, `npm run lint`, `npm run test:e2e`, `npm run build`
- Fixes during validation: surfaced embedding/indexing status through the knowledge API/UI, added safer E2E feedback coverage, fixed `scripts/knowledge-data.ts` TypeScript narrowing.

**Status:** Validated — ready for Feature 03 grounded chat wiring.
