# 01 Consent Ledger

## Objective

Track consent before email, SMS, or voice outreach.

## Build Plan

- [x] Add `ConsentRecord`.
- [x] Store channel, source, consent timestamp, and revocation timestamp.
- [x] Add helper to check active consent.
- [x] Add opt-out handling placeholder.
- [x] Add lead/session and rep/org scoping.
- [x] Gate email, SMS, and AI voice scheduling on active consent.
- [x] Gate Hermes SMS, AI call, and bulk outreach execution on the consent ledger.
- [x] Add CRM consent API for recording and revoking lead consent.

## Validation

- [x] No SMS without SMS consent.
- [x] No voice call without voice consent.
- [x] Revoked consent blocks future outreach.
- [x] Hermes execute-mode outreach is blocked without session consent.
- [x] Consent from another owner org does not unlock Hermes actions.
- [x] CRM API records consent with captured text and recorded-by metadata.
- [x] Rep/org-scoped ledger access is validated.

## Implementation References

- `prisma/schema.prisma`
- `prisma/migrations/20260608140000_consent_ledger/migration.sql`
- `src/lib/crm/consent.ts`
- `src/lib/crm/follow-up.ts`
- `src/lib/hermes/policy-service.ts`
- `src/app/api/crm/leads/[id]/consent/route.ts`
- `tests/unit/crm-consent.test.ts`
- `tests/unit/hermes-consent-gate.test.ts`
- `tests/integration/crm-consent-ledger.test.ts`

## Validator Notes

- Validated on 2026-06-12.
- Added a cross-owner regression so a consented session outside Benjamin's org cannot unlock Benjamin's Hermes SMS execution.
- Updated older Hermes approval/audit tests to include consent context for AI call actions.
- Fixed a production TypeScript narrowing issue in the follow-up consent gate.
- Full validation: targeted consent/Hermes suite 41/41, full Vitest suite 212/212, Prisma validate/generate, migration status, lint, production build, and Playwright E2E all passed.

## Done Criteria

Complete and validated. Outbound email, SMS, AI voice, and Hermes execute-mode outreach can verify active, scoped consent before acting.
