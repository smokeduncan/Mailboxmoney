# 02 Content Generation

## Objective

Generate useful compliant campaign drafts.

## Build Plan

- [x] Add generation service for Campaign Studio drafts only.
- [x] Add prompt templates for `post`, `ad`, `email`, `sms`, `script`, and `landing_copy`.
- [x] Ground generation in approved knowledge docs, approved claims, disclaimers, rebuttals, and source snippets.
- [x] Add variant generation with a safe maximum variant count.
- [x] Create generated outputs as `CampaignAsset` records with `complianceStatus: "needs_review"` by default.
- [x] Add dashboard-auth API route `POST /api/campaign/generate`.
- [x] Add Campaign Studio UI controls for content goal, tone, audience, asset type, and variant count.
- [x] Require SMS output to include consent/opt-out reminder metadata and never send live SMS.
- [x] Require ad/social/business opportunity content to avoid unsupported income, rank, lifestyle, guarantee, health, or medical claims.
- [x] Record generation inputs, source summaries, and safety decisions in `CampaignAssetRevision` or a generation metadata field.
- [x] Keep Hermes execution out of scope; this feature drafts only.

## Validation

- [x] Unit test prompt builder includes approved source snippets and required disclaimers.
- [x] Unit test prompt builder rejects unsupported asset types, empty goals, and excessive variant counts.
- [x] Unit test claim guard blocks income, rank, guarantee, medical, health, and easy-money claims.
- [x] Unit test SMS generation metadata requires consent and opt-out consideration.
- [x] Unit test generated variants are stored as `CampaignAsset` records with `needs_review`, not `approved`.
- [x] Integration test `POST /api/campaign/generate` requires dashboard auth.
- [x] Integration test generation creates 1-N campaign assets scoped to the rep/org owner.
- [x] Integration test generation refuses unsafe prompts and does not create assets.
- [x] Integration test generated assets never publish, send, launch ads, or call external platforms.
- [x] Integration test generated assets include revision/audit history with prompt inputs and source summary.
- [x] Dashboard test confirms Campaign Studio exposes generation controls without send/publish/ad-launch buttons.
- [x] Dashboard test confirms generated drafts appear in the asset list with `needs_review`.
- [x] Dashboard test confirms blocked-claim errors are shown safely without creating drafts.
- [x] `npm test`, lint, build, e2e, and live dashboard smoke pass.

## Validator Notes - 2026-06-17 (Dashboard generation controls)

- `CampaignStudioPanel` generation section: goal, tone, audience, asset type, variant count → `POST /api/campaign/generate`.
- Generated drafts merge into the asset table immediately and reload from `/api/campaign/assets`; status renders as `needs_review`.
- Blocked-claim responses (`unsafe_claim_request`) show a dedicated `role="alert"` message in the generation panel; no send/publish/launch/Nas/Hermes execution controls.
- Validator fix: login form no longer requires a blank dashboard token when no `DASHBOARD_ACCESS_TOKEN` is configured locally; dashboard E2E now runs in no-token local mode.
- Live browser smoke: logged into `/dashboard`, confirmed generation controls, generated a safe post draft, verified `needs_review`, and cleaned the smoke assets from Postgres.
- Evidence: 34 targeted generation tests, 360 full tests, Prisma validate/migrate status, lint, build, 10 e2e tests, direct API smoke, and live dashboard smoke.

## Validator Notes - 2026-06-16 (tests-first)

- Test files: `tests/unit/campaign-generation.test.ts`, `tests/integration/campaign-generation-route.test.ts`, `tests/unit/campaign-studio-panel-generation.test.tsx`.
- UI: `CampaignStudioPanel` generation section with goal/tone/audience/type/variant controls; no send/publish/launch buttons.
- 30 targeted generation tests green across unit + integration + UI.

## Validator Notes - 2026-06-16 (Codex validation)

- Backend/API generation is validated: variants, prompt templates, grounding inputs, unsafe-claim guards, SMS draft metadata, `needs_review` persistence, revision snapshots, and no external sends/publishes/ad launches.
- Validation hardening added atomic generated-variant safety: if any provider draft contains unsupported claims, no earlier safe-looking draft is persisted.
- Live API smoke passed: `POST /api/campaign/generate` returned `201`, `draftOnly: true`, one `email` asset with `complianceStatus: "needs_review"`, then the smoke asset was deleted.
- Superseded by 2026-06-17 dashboard generation controls validation above.

## Cursor Test Prompt

```text
Build tests first for Phase 9 Feature 02 — Content Generation.

Goal:
Add test coverage for compliant Campaign Studio draft generation before or while implementing the feature.

Required test files:
- tests/unit/campaign-generation.test.ts
- tests/integration/campaign-generation-route.test.ts
- tests/unit/campaign-studio-panel-generation.test.tsx if UI controls are added

Unit test cases:
1. Prompt builder supports post, ad, email, sms, script, and landing_copy.
2. Prompt builder includes approved source snippets/disclaimers and excludes unapproved knowledge.
3. Empty goal, unsupported asset type, and excessive variant count are rejected.
4. Unsafe requested claims are blocked/refused:
   - income guarantees
   - rank/lifestyle promises
   - health/medical/product cure claims
   - easy-money or guaranteed-results language
5. SMS generation requires consent/opt-out metadata and remains draft-only.
6. Generated variants become CampaignAsset drafts with complianceStatus needs_review, never approved.

Integration test cases:
1. POST /api/campaign/generate requires dashboard auth.
2. Valid request creates 1-N CampaignAsset rows scoped to the authenticated rep/org owner.
3. Generated assets include title, assetType, content, targetAudience, funnelSlug, createdBy, updatedBy.
4. Generated assets record CampaignAssetRevision history with generation inputs/source summary.
5. Unsafe request returns 400 or safe refusal and creates no CampaignAsset rows.
6. Route never sends SMS/email, publishes social posts, launches ads, calls Nas, or calls external ad platforms.

Dashboard/UI test cases if UI is added:
1. Campaign Studio shows generate controls for goal, tone, audience, asset type, and variant count.
2. UI clearly says drafts require review.
3. UI has no send, publish, launch ad, or external-platform execution button.

Validation commands:
- npm test -- tests/unit/campaign-generation.test.ts tests/integration/campaign-generation-route.test.ts
- npm test
- npm run lint
- npm run build
- npm run test:e2e
```

## Done Criteria

This feature is complete when reps can generate usable marketing drafts safely.

## Notes

- Content generation must be storage-only in this feature.
- Generated copy must be reviewable before any future export, approval, publishing, SMS/email sending, or ad launch.
- If OpenAI/API credentials are missing, tests should mock the generation provider and the feature should fail safely.
