# 02 QR Generation

## Objective

Generate shareable QR codes and referral links.

## Build Plan

- [x] Install QR generation dependency.
- [x] Create QR utility.
- [x] Create `GET /api/qr/[slug]`.
- [x] Support PNG output first.
- [ ] Add copy-link and download behavior later in dashboard.

## Implementation

- Packages: `qrcode`, `sharp`, `jsqr`
- Utility: `src/lib/qr.ts` — `buildFunnelUrl`, `generateQrPng`, `generateQrPngForSlug`
- Branded renderer: `src/lib/qr-brand.ts` — custom SVG QR artwork rendered to PNG
- API: `src/app/api/qr/[slug]/route.ts`
- Env: `APP_BASE_URL` (default `https://rankhackers.io`)
- Test helper: `tests/helpers/decodeQrPng.ts` — decodes rendered PNGs with `jsqr`
- Tests: `tests/unit/qr.test.ts`, `tests/integration/qr-route.test.ts`, e2e smoke

## Validation

- [x] QR encodes `https://rankhackers.io/r/{slug}`.
- [x] Endpoint returns image content.
- [x] Invalid slug fails gracefully.
- [x] Valid seeded rep returns `200` with `Content-Type: image/png`.
- [x] PNG response has a valid PNG magic header.
- [x] Unknown slug returns `404` with `{ "error": "Rep not found" }`.
- [x] Cache header uses `public, max-age=3600, stale-while-revalidate=86400`.
- [x] `npm run db:validate` passes.
- [x] `npm run db:generate` passes.
- [x] `npm run db:seed` passes.
- [x] `npm test` passes.
- [x] `npm run lint` passes.
- [x] `npm run test:e2e` passes.
- [x] `npm run build` passes.

## Codex Validation Notes

- Validated on June 7, 2026.
- Local Postgres was running on port `5434`.
- Prisma validation, client generation, and seed completed successfully.
- Test suite passed with 8 files and 29 tests.
- Playwright passed with 3 E2E tests, including QR API smoke.
- Direct API smoke confirmed `/api/qr/benjamin-smokovich` returns a `3846` byte PNG.
- Direct API smoke confirmed `/api/qr/not-a-real-rep` returns `404` JSON.
- Initial Prisma generation hit a Windows file lock from the local Next dev server on port `3000`; Codex stopped that local server and reran generation successfully.

## Branded QR Validation Addendum

- Revalidated branded QR output on June 7, 2026.
- `src/lib/qr-brand.ts` renders the Rankhackers dark frame, teal/cyan dot styling, finder rings, center chevron logo, and rep footer label.
- API passes `rep.displayName` into QR generation so each rep image is personalized.
- `npm run db:validate`, `npm run db:generate`, `npm run db:seed`, `npm test`, `npm run lint`, `npm run test:e2e`, and `npm run build` passed.
- Test suite passed with 8 files and 30 tests.
- Playwright passed with 3 E2E tests, including QR API smoke.
- Direct API smoke confirmed `benjamin-smokovich` and `sofia-r` return `200 image/png` with cache headers.
- Direct API smoke confirmed `not-a-real-rep` returns `404` JSON.
- PNG metadata confirmed branded QR images are `512x554`, allowing footer space below the QR panel.
- Visual QA confirmed Benjamin and Sofia QR images are on-brand and correctly personalized.
- Automated scanner decode was later completed with `jsqr`; see addendum below.

## QR Decode Validation Addendum

- Revalidated QR scanability on June 8, 2026.
- Added `jsqr` as a pure-JS QR decoder for CI/headless verification.
- Added `tests/helpers/decodeQrPng.ts`, which reads PNG pixels with `sharp`, decodes with `jsqr`, and falls back to footer crop plus 2x nearest-neighbor upscale.
- Unit tests confirm branded QR PNGs for `benjamin-smokovich` and `sofia-r` decode to exact funnel URLs.
- Integration test confirms `GET /api/qr/[slug]` returns a PNG that decodes to `${APP_BASE_URL}/r/{slug}`.
- QR renderer was tuned for scanability: square modules, matrix-driven finders, solid teal modules, smaller center logo, and no QR-panel shadow bleed.
- Focused command `npm test -- tests/unit/qr.test.ts tests/integration/qr-route.test.ts` passed with 2 files and 12 tests.
- Full gate passed: `npm run db:validate`, `npm run db:generate`, `npm run db:seed`, `npm test`, `npm run lint`, `npm run test:e2e`, and `npm run build`.
- Full test suite passed with 8 files and 33 tests.
- Live API smoke decoded `/api/qr/benjamin-smokovich` to `https://rankhackers.io/r/benjamin-smokovich`.
- Live API smoke decoded `/api/qr/sofia-r` to `https://rankhackers.io/r/sofia-r`.
- Live API smoke confirmed `/api/qr/not-a-real-rep` returns `404` JSON.

## Done Criteria

This feature is complete when a rep URL can be encoded as a scannable QR image.

**Status:** Validated complete by Codex (dashboard copy/download deferred to Phase 5).
