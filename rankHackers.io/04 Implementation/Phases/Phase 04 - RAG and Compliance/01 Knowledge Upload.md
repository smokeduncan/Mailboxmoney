# 01 Knowledge Upload

## Objective

Allow admins to upload approved knowledge sources.

## Build Plan

- [x] Add `KnowledgeDoc` model.
- [x] Add upload API for `.txt` and `.md` first.
- [x] Add admin upload UI.
- [x] Store title, content, source, and timestamps.
- [x] Add file validation and size limits.

## Implementation

- Schema: `prisma/schema.prisma` — `KnowledgeDocCategory` enum and `KnowledgeDoc` fields (`category`, `source`)
- Migration: `prisma/migrations/20260608231210_knowledge_doc_category_source`
- Library: `src/lib/knowledge-doc.ts` — validation, sanitization, CRUD helpers
- API: `src/app/api/knowledge/route.ts`, `src/app/api/knowledge/[id]/route.ts`
- Admin UI: `src/app/internal/knowledge/page.tsx`, `src/components/knowledge/KnowledgeAdminPanel.tsx`
- Tests: `tests/unit/knowledge-doc.test.ts`, `tests/integration/knowledge-route.test.ts`

## Validation

- [x] Text and Markdown uploads work.
- [x] Unsupported file types are rejected.
- [x] Uploads are sanitized.
- [x] Uploaded docs appear in admin list.
- [x] Compliance categories supported: product, opportunity, FAQ, disclaimer, rebuttal.
- [x] `npm run db:validate` passes.
- [x] `npm run db:generate` passes.
- [x] `npm test` passes.
- [x] `npm run lint` passes.
- [x] `npm run build` passes.

## Notes

- Knowledge docs are stored only in Feature 01. Embeddings and chat retrieval ship in [[02 Embeddings and Retrieval]].
- Internal admin page: `/internal/knowledge` (no auth gate yet; dashboard auth comes later).

## Done Criteria

This feature is complete when approved knowledge can enter the system safely.

## Codex Validation

- Date: 2026-06-08
- Result: Passed after fixing the admin success-message reset.
- Commands: `npm run db:validate`, `npm run db:generate`, `npm run db:seed`, `npm test`, `npm run lint`, `npm run test:e2e`, `npm run build`
- Browser QA: `/internal/knowledge` loads with no console warnings; manual create shows success status and stored doc.
- E2E QA: added markdown upload/delete coverage for `/internal/knowledge`.

**Status:** Validated — ready for Feature 02 retrieval work.
