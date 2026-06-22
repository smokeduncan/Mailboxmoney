# 02 Nas Health

## Objective

Expose precise, safe Nas connection status without exposing secrets or depending on Nas for core app functionality.

## Build Plan

- [x] Formalize health statuses: `not_connected`, `misconfigured`, `connected`, `error`, `unsupported`.
- [x] Extend health response with `configuredFields`, `missingFields`, `lastSuccessfulCheckAt`.
- [x] Distinguish no credentials vs partial vs forbidden vs connected vs failing health checks.
- [x] Persist health snapshot to `IntegrationConnection` and `NasSyncState`.
- [x] Improve dashboard Integration Health panel with missing fields and last check time.

## Validation

- [x] No credentials returns `not_connected` with all missing fields listed.
- [x] Partial credentials return `misconfigured` with configured/missing field lists.
- [x] Forbidden Zapier/webhook config returns `error`.
- [x] Complete official config with successful health check returns `connected`.
- [x] Failed health check returns `error` without exposing token.
- [x] Official 501/404 health endpoint returns `unsupported`.
- [x] Health snapshot persists to `IntegrationConnection` and `NasSyncState`.
- [x] Dashboard integration health shows Nas status and missing fields.
- [x] `npm test`, lint, build, and e2e pass.

## Validator Notes - 2026-06-15

- Targeted validation passed: `npm test -- tests/unit/nas-connector.test.ts tests/integration/nas-connector.test.ts tests/unit/env.test.ts tests/integration/dashboard-route.test.ts` ran 26/26 tests green.
- Full validation passed: `npx prisma validate`, `npx prisma generate`, `npx prisma migrate status`, `npm test` (268/268), `npm run lint`, `npm run build`, and `npm run test:e2e` (8/8).
- Local dashboard verification passed at `/dashboard`: Integration Health shows `nas`, status `not_connected`, configured `no`, missing `NAS_API_BASE_URL`, `NAS_API_TOKEN`, and `NAS_COMMUNITY_ID`, with a current last check timestamp.
- Secret handling passed: dashboard/API-facing health displays only environment field names and redacted metadata; no bearer token, API key value, or secret-shaped credential appeared in the live dashboard.
- Non-blocking behavior passed: Rankhackers.io remains fully usable with Nas disconnected.
- Known unrelated warning remains: `src/components/dashboard/QrManagementPanel.tsx` uses a plain `<img>` for the QR image, causing the existing Next.js optimization warning.

## Done Criteria

This feature is complete when Nas status is precise, persisted, visible in the dashboard, and non-blocking.

## Notes

- Rankhackers.io remains source of truth; Nas health is informational only in v1.
- Secrets never appear in API responses, dashboard payloads, or persisted metadata.
