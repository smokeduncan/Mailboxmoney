# 01 Campaign Assets

## Objective

Store and manage compliant marketing assets before AI generation, approvals, or ad exports are added.

## Build Plan

- [x] Expand `CampaignAsset` with owner/rep context, asset types, compliance status, and audit fields.
- [x] Add `CampaignAssetRevision` for owner edits and status changes.
- [x] Add service functions: create, list, update, archive.
- [x] Add dashboard-auth API routes under `/api/campaign/assets`.
- [x] Add Campaign Studio dashboard panel for list/create/edit/archive.
- [x] Add unit and integration tests.

## Validation

- [x] Assets store title, type, content, audience, funnel/rep context, and compliance status.
- [x] Draft assets do not publish, send, or launch ads.
- [x] Owner/org scoping is enforced on list/read/update/archive.
- [x] Revisions record create/update/status/archive events.
- [x] `npm test`, lint, build, and e2e pass.

## Validator Notes - 2026-06-16

- Migration: `20260616120000_campaign_assets` expands `CampaignAsset`, adds `CampaignAssetRevision`, and links `CampaignApproval` to assets.
- API routes: `GET/POST /api/campaign/assets`, `GET/PUT /api/campaign/assets/[id]`, `POST /api/campaign/assets/[id]/archive`.
- Dashboard: `CampaignStudioPanel` on `/dashboard` for list/create/edit/archive with org/rep scope filters.
- Targeted validation passed: `npm test -- tests/unit/campaign-types.test.ts tests/integration/campaign-assets.test.ts tests/integration/campaign-assets-route.test.ts tests/integration/dashboard-route.test.ts` ran 12/12 tests green.
- Full validation passed: `npx prisma validate`, `npx prisma generate`, `npx prisma migrate status`, `npm test` (338/338), `npm run lint` (0 errors, 1 existing QR image warning), `npm run build`, and `npm run test:e2e` (8/8).
- Live dashboard verification passed at `/dashboard`: Campaign Studio renders storage-only copy, filters, asset editor fields, and no publish/send/ad-launch controls.
- Live API verification passed: dashboard-auth create, update to `needs_review`, and archive returned 201/200/200; validation asset and revisions were cleaned up afterward.

## Done Criteria

This feature is complete when reps can save and manage campaign assets in the dashboard without external publishing or Hermes execution.

## Notes

- Asset types: `post`, `email`, `sms`, `ad`, `script`, `image`, `qr`, `landing_copy`.
- Compliance statuses: `draft`, `needs_review`, `approved`, `rejected`, `archived`.
- Hermes drafting, compliance review workflow, and exports remain later Phase 9 features.
