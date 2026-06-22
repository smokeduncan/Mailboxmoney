# 04 AI Voice Calls

## Objective

Add consent-gated, Hermes-policy-gated AI voice call **drafts** for opted-in warm leads — without placing live calls in this feature.

## Build Plan

- [x] Extend `AiCall` with draft/approval metadata and follow-up linkage.
- [x] Add `src/lib/crm/voice-gates.ts` for consent, policy, and approval gating.
- [x] Wire nurture `voice` follow-up jobs into the voice gate.
- [x] Integrate Hermes approval for `call.ai_outbound`.
- [x] Create review `LeadTask` items for reps.
- [x] Add audit events for drafted, queued, approved, rejected, and failed calls.
- [x] Surface draft counts in dashboard AI calls panel.
- [ ] Add Twilio scheduling stub (future live-dial phase).
- [ ] Add Twilio voice webhook (future live-dial phase).
- [ ] Use rebuttal engine during live call flow (future live-dial phase).

## Validation

- [x] Call draft cannot be created without consent.
- [x] Call draft requires Hermes approval queue entry.
- [x] Do-not-contact and revoked consent fail safely.
- [x] Owner approval marks call approved without dialing.
- [x] Owner rejection marks call cancelled/failed.
- [x] Concurrent processors do not duplicate AI call records.
- [ ] Twilio missing env returns safe stub (future live-dial phase).
- [ ] Webhook can parse speech result (future live-dial phase).

## Done Criteria

This feature is complete when due voice nurture jobs produce consent- and policy-gated AI call drafts, SMS/email gates remain unchanged, and no live voice provider is invoked.

## Notes

- Uses Hermes `call.ai_outbound` in execute mode with approval-required default.
- Owner approval sets `AiCall.status = approved` only — live dialing belongs to a later phase.
- `completed` status is reserved for future provider callbacks.

## Validator Notes - 2026-06-13

- Confirmed schema validity, Prisma Client generation, and database migration status with 11 migrations applied.
- Confirmed targeted voice tests pass for consent blocking, do-not-contact blocking, approval/rejection, audit logging, and duplicate prevention.
- Confirmed full validation stack passes: Vitest, lint, production build, and Playwright E2E.
- Confirmed no live voice provider or Twilio dial path is invoked by this feature.
- Confirmed `/dashboard` AI calls panel renders draft counts and recent call rows without browser console errors.
