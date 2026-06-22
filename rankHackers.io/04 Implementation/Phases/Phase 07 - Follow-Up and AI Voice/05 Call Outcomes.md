# 05 Call Outcomes

## Objective

Record and display AI voice call results for approved drafts — without placing live calls.

## Build Plan

- [x] Extend `AiCall` with outcome metadata (`transcriptText`, `disposition`, `nextStep`, `recordedBy`, `outcomeNotes`).
- [x] Add `src/lib/crm/call-outcomes.ts` service (start, complete, fail, cancel).
- [x] Add dashboard-auth-protected `/api/calls` routes.
- [x] Improve dashboard AI calls panel with review/outcome controls.
- [x] Store rebuttal IDs and increment usage counts on completion.
- [x] Add Hermes audit events for started/completed/failed/cancelled/outcome_recorded.

## Validation

Validated 2026-06-13: `npx prisma validate`, `npx prisma generate`, `npx prisma migrate status` (12 migrations), `npm test` (252 passed), `npm run lint` (0 errors, 1 existing warning), `npm run build`, and `npm run test:e2e` (8 passed). Feature 04 voice-gate tests still pass. No Twilio/live provider calls.

- [x] Cannot start unapproved call.
- [x] Approved call moves to `in_progress` without provider dial.
- [x] Completing call records outcome, duration, transcript, rebuttals, and `completedAt`.
- [x] Completing with next step creates follow-up `LeadTask`.
- [x] Fail/cancel record reason and audit metadata.
- [x] API routes enforce dashboard auth and org scoping.
- [x] Dashboard summary includes completed/outcome data.
- [x] Dispositions include converted purchase, converted signup, callback requested, not interested, no answer, and voicemail.

## Done Criteria

This feature is complete when approved AI call drafts can be reviewed and closed out in the dashboard with measurable outcomes — and no live voice provider is invoked.

## Notes

- `completed` status is only set through explicit rep/admin outcome recording in v1.
- Live Twilio/provider callbacks belong to a future dial phase.
