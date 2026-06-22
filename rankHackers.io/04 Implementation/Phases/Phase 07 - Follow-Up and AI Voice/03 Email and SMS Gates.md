# 03 Email And SMS Gates

## Objective

Turn processed nurture follow-up jobs into safe, owner-approved email/SMS **drafts** for rep review — without sending live messages in this feature.

## Build Plan

- [x] Add email follow-up draft gate for `FollowUpJob`.
- [x] Add SMS follow-up draft gate with Hermes approval queue.
- [x] Make SMS approval-required in v1.
- [x] Create reviewable `OutboundMessage` rows and matching `LeadTask` items.
- [x] Add draft/blocked audit logging.
- [x] Add opt-out language placeholders.
- [x] Preserve nurture scheduler + cron auth (no provider wiring).

## Validation

- [x] Email with consent creates a reviewable draft/task (not sent).
- [x] SMS with consent creates approval-required draft/task (not sent).
- [x] Missing/revoked consent fails safely.
- [x] Do-not-contact leads fail safely.
- [x] Cron route still requires `CRON_SECRET`.
- [x] No real outbound provider is called.
- [x] Existing nurture scheduler tests still pass.

## Done Criteria

This feature is complete when due nurture jobs produce consent- and policy-gated drafts only, SMS stays in the Hermes approval queue, and no live email/SMS provider is invoked.

## Notes

- Email uses Hermes `email.draft` policy evaluation in `draft` mode.
- SMS uses Hermes `sms.send` policy evaluation and queues `pending_approval` actions.
- Owner approval marks SMS drafts `approved` but does **not** send messages yet — live delivery belongs to a later phase.

## Validator Notes - 2026-06-13

- Confirmed draft-only behavior with full Vitest, lint, build, and Playwright E2E validation.
- Fixed `OutboundMessage` creation typing to use scalar foreign keys safely for follow-up-linked draft records.
- Updated scheduler tests to validate durable draft/message state instead of old live-send counters.
- Isolated Hermes revocation/audit tests from the shared Benjamin sponsor so full-suite parallel validation stays stable.
- Hardened CRM lead sync against deleted-session races during parallel tests.
- Remaining lint item is the existing dashboard QR `<img>` warning, unrelated to this feature.
