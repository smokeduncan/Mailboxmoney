# 04 Sync Methods

## Objective

Implement safe, optional Nas sync method scaffolding behind official credential readiness — without Zapier, webhooks, scraping, or unofficial endpoints.

## Build Plan

- [x] Add `src/lib/integrations/nas-sync.ts` with official API request helpers.
- [x] Implement `createReferralDestination`, `getOrders`, `getMembers`, `syncLead`.
- [x] Gate methods by credential readiness: `not_connected`, `misconfigured`, `ready`.
- [x] Return `unsupported` for unavailable official endpoints (404/501).
- [x] Redact token values from sync errors and public payloads.
- [x] Persist sync metadata to `IntegrationConnection` and `NasSyncState` (no secrets).
- [x] Wire `NasConnector` methods to sync layer.

## Validation

- [x] No credentials → `not_connected` for each method.
- [x] Partial credentials → `misconfigured` for each method.
- [x] Ready credentials + unavailable endpoint → `unsupported`.
- [x] Error responses redact `NAS_API_TOKEN` values.
- [x] Mocked successful responses map orders/members/leads/referrals.
- [x] Persisted sync metadata contains no secrets.
- [x] `npm test`, lint, build, and e2e pass.

## Validator Notes - 2026-06-15

- Targeted validation passed: `npm test -- tests/unit/nas-sync.test.ts tests/unit/nas-connector.test.ts tests/unit/nas-credentials.test.ts tests/integration/nas-connector.test.ts` — 46/46 tests covering all four methods (`createReferralDestination`, `getOrders`, `getMembers`, `syncLead`), credential gates, redaction, and persistence.
- Full validation passed: `npx prisma validate`, `npx prisma generate`, `npx prisma migrate status`, `npm test` (298/298), `npm run lint` (0 errors, 1 pre-existing img warning), `npm run build`, and `npm run test:e2e` (8/8).
- Build fix: `persistNasSyncOutcome` casts `syncPatch` to `Prisma.InputJsonValue` for `NasSyncState.state` upserts.
- Validation hardening: early credential failures now persist `not_connected` / `misconfigured` outcomes, and unsupported endpoint results now persist `unsupported` on `IntegrationConnection` and `NasSyncState`.
- Coverage hardening: mocked success mapping now covers orders, members, leads, and referral destinations.
- Security: sync errors and persisted metadata redact `NAS_API_TOKEN`; `NAS_API_BASE_URL` remains HTTPS-only.

## Done Criteria

This feature is complete when Nas sync methods are callable through the official connector, fail safely, and never destabilize Rankhackers when Nas is disconnected.

## Notes

- Rankhackers.io remains source of truth for referrals, CRM, tree, attribution, compliance, and Hermes permissions.
- Official API paths used in v1: `/referral-destinations`, `/orders`, `/members`, `/leads/sync` under `NAS_API_BASE_URL` (HTTPS only).
- Nas sync results are informational/optional — they do not overwrite Rankhackers-owned records in v1.
