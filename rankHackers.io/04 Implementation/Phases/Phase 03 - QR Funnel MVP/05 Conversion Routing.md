# 05 Conversion Routing

## Objective

Route prospect intent into purchase, signup, booking, lead, or nurture records.

## Build Plan

- [x] Add `Conversion` model.
- [x] Add sponsor resolution helper.
- [x] Add `POST /api/conversions`.
- [x] Add `ConversionActions` in chat.
- [x] Store amount, volume, sponsor, session, and type.

## Validation

- [x] Rep context sponsor overrides default.
- [x] Missing rep context uses Benjamin Smokovich.
- [x] Supported conversion types are accepted.
- [x] Invalid conversion type is rejected.
- [x] Session rep attribution works when explicit `repSlug` is omitted.
- [x] Chat intent suggests conversion CTA.
- [x] Nurture intent auto-routes to a `nurture` conversion.
- [x] Browser CTA creates a conversion and shows confirmation feedback.
- [x] Mobile conversion UI has no horizontal overflow.
- [x] `npm run db:validate` passes.
- [x] `npm run db:generate` passes.
- [x] `npm run db:seed` passes.
- [x] `npm test` passes.
- [x] `npm run lint` passes.
- [x] `npm run test:e2e` passes.
- [x] `npm run build` passes.

## Implementation

- API: `src/app/api/conversions/route.ts` — validates conversion type and records outcomes.
- Routing: `src/lib/conversion-routing.ts` — supported types, status mapping, CTA suggestions, and confirmation copy.
- Persistence: `src/lib/conversions.ts` — records conversions, updates session status, handles idempotent session CTAs, and supports Benjamin fallback.
- Attribution: `src/lib/sponsor.ts` — resolves sponsor by rep slug or default sponsor.
- UI: `src/components/funnel/ConversionActions.tsx` — chat CTA buttons and confirmation feedback.
- Chat integration: `src/components/funnel/ChatWindow.tsx` and `src/lib/funnel-chat.ts` — suggested conversions and nurture auto-routing.

## Codex Validation Notes

- Validated on June 8, 2026.
- Codex found and fixed one validation gap: missing rep context did not fall back to Benjamin because `POST /api/conversions` required `repSlug`.
- Fix allows explicit rep attribution, session-derived attribution, and true missing-context fallback to Benjamin Smokovich.
- Focused conversion tests passed with 2 files and 11 tests.
- Full gate passed: `npm run db:validate`, `npm run db:generate`, `npm run db:seed`, `npm test`, `npm run lint`, `npm run test:e2e`, and `npm run build`.
- Test suite passed with 16 files and 62 tests.
- Playwright passed with 7 E2E tests.
- Build registered `/api/conversions` as a dynamic route.
- Direct API smoke confirmed Sofia signup conversion is attributed to `sofia-r` and marks the session `converted`.
- Direct API smoke confirmed missing session and rep context falls back to `benjamin-smokovich`.
- Direct API smoke confirmed invalid conversion type returns `400`.
- Browser QA confirmed chat shows conversion actions after reply, suggested CTA is highlighted, clicking `Buy product` saves conversion feedback, and mobile has no horizontal overflow.

## Done Criteria

This feature is complete when prospect outcomes are stored with correct attribution.

**Status:** Validated complete by Codex.
