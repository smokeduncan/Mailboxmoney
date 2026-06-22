# 03 Funnel Route

## Objective

Build `/r/[slug]` as the prospect entry point.

## Build Plan

- [x] Add route `src/app/r/[slug]/page.tsx`.
- [x] Load rep profile by slug.
- [x] Show rep branding.
- [x] Show QR/share card.
- [x] Embed chat shell.

## Validation

- [x] Valid slug renders funnel.
- [x] Invalid slug shows friendly not-found state.
- [x] Funnel is usable on mobile.
- [x] Rankhackers branding is present.
- [x] `npm run db:validate` passes.
- [x] `npm run db:generate` passes.
- [x] `npm run db:seed` passes.
- [x] `npm test` passes.
- [x] `npm run lint` passes.
- [x] `npm run test:e2e` passes.
- [x] `npm run build` passes.

## Implementation

- Route: `src/app/r/[slug]/page.tsx` — server-rendered rep lookup, metadata, and `notFound()` for invalid slugs.
- Not found: `src/app/r/[slug]/not-found.tsx` — friendly fallback with default funnel and home links.
- Components: `src/components/funnel/FunnelLanding.tsx`, `QrShareCard.tsx`, and `ChatShell.tsx`.
- Styles: `src/styles/funnel.css`.

## Codex Validation Notes

- Validated on June 8, 2026.
- Local Postgres was running on port `5434`.
- Full gate passed: `npm run db:validate`, `npm run db:generate`, `npm run db:seed`, `npm test`, `npm run lint`, `npm run test:e2e`, and `npm run build`.
- Test suite passed with 10 files and 37 tests.
- Playwright passed with 5 E2E tests.
- Build registered `/r/[slug]` as a dynamic route.
- Browser QA confirmed `/r/benjamin-smokovich` renders the funnel with dynamic metadata, disabled chat input, QR image, and Rankhackers branding.
- Browser QA confirmed `/r/sofia-r` renders sponsor attribution to Benjamin Smokovich.
- Browser QA confirmed `/r/unknown-rep-slug-xyz` returns the friendly not-found page.
- Mobile QA initially found horizontal overflow from the rep pill; Codex fixed this in `src/styles/funnel.css` with constrained width and ellipsis.
- Revalidated mobile at `375px`; body width matched viewport and no horizontal overflow remained.

## Done Criteria

This feature is complete when prospects have a working funnel landing page.

**Status:** Validated complete by Codex.
