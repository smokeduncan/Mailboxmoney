# 06 Advanced CRM Intelligence

## Status

Validated — conversation extraction, lead profiles, pipeline, scoring, tasks, consent, and dashboard CRM views.

## Build Plan

- [x] Add CRM intelligence types for lead profile, signals, score, stage history, tasks, notes, consent, extraction.
- [x] Add conversation extraction service with confidence and evidence.
- [x] Persist extracted fields without overwriting rep-locked fields unless higher confidence.
- [x] Add CRM APIs for leads, pipeline, tasks, notes, consent, extract, next-actions.
- [x] Upgrade dashboard CRM to Advanced CRM with filters and detail panel.
- [x] Wire chat turns to `syncLeadProfileFromSession`.
- [x] Add tests for extraction, consent gating, stages, tasks, risk flags, dashboard data.

## Validation

- [x] Chat transcript creates/updates lead profile with rep attribution.
- [x] Extracted identity fields stored only when volunteered or clearly implied.
- [x] Intent, stage, objections, interest signals, next-best action visible in CRM.
- [x] Lead score explains hot/warm/cold band.
- [x] Consent blocks outbound email/SMS/voice recommendations when missing.
- [x] Do-not-contact language creates blocked state.
- [x] Rep edits lock fields against lower-confidence overwrite.
- [x] Dashboard filters by stage, score band, consent.
- [x] Tests cover extraction, consent, stages, sync, and list/detail APIs.

## Implementation

- Libs: `src/lib/crm/*`
- APIs: `/api/crm/leads`, `/api/crm/pipeline`, `/api/crm/next-actions`, nested lead routes
- UI: `AdvancedCrmPanel` on `/dashboard`
- Chat hook: `syncLeadProfileFromSession` after each assistant turn
