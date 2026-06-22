# 01 Rep Profiles

## Objective

Add rep identity, slug, sponsor relationship, and seed data.

## Build Plan

- [x] Add `User` and `RepProfile` models.
- [x] Add recursive `sponsorId` relationship.
- [x] Seed Benjamin Smokovich.
- [x] Seed sample downline reps.
- [x] Add `getRepBySlug`.

## Implementation

- Models: `prisma/schema.prisma` (`User`, `RepProfile`, recursive `sponsorId`)
- Seed: `prisma/seed.ts` — Benjamin, Sofia, Diego, Marcus, Aisha
- Library: `src/lib/rep.ts` — `getRepBySlug`, `getDefaultSponsorRep`, `resolveRepBySlug`, `getRepDownline`
- Tests: `tests/unit/rep.test.ts`, `tests/integration/rep.test.ts`

## Validation

- [x] Unknown slug returns null.
- [x] Benjamin exists with `benjamin-smokovich` slug.
- [x] Downline relationship can be queried.
- [x] Default sponsor fallback resolves to Benjamin Smokovich.
- [x] Seed data creates Benjamin, Sofia, Diego, Marcus, and Aisha with expected sponsor links.
- [x] `npm run db:validate` passes.
- [x] `npm run db:generate` passes.
- [x] `npm run db:seed` passes.
- [x] `npm test` passes.
- [x] `npm run lint` passes.
- [x] `npm run build` passes.

## Codex Validation Notes

- Validated on June 7, 2026.
- Local Postgres was running on port `5434`.
- Prisma schema validation and client generation passed.
- Seed completed with default sponsor `Benjamin Smokovich (benjamin-smokovich)`.
- Test suite passed with 6 files and 20 tests.
- Direct database check confirmed Benjamin sponsors `diego-m` and `sofia-r`.
- Direct database check confirmed Sofia sponsors `aisha-k` and `marcus-l`.
- Direct database check confirmed unknown slug fallback is covered by integration tests.

## Done Criteria

This feature is complete when a rep can be resolved from a slug and sponsor context exists.

**Status:** Validated complete by Codex.
