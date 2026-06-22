# 05 Contract Tests And Dashboard

## Objective

Validate connector behavior through contract tests and expose Nas health/sync status in the dashboard without leaking secrets.

## Build Plan

- [x] Add contract tests for `CommunityPlatformConnector` (`getHealth`, sync methods).
- [x] Cover `not_connected`, `misconfigured`, forbidden config, `unsupported`, mocked success, and redacted errors.
- [x] Extend dashboard integration health with Nas sync snapshot fields.
- [x] Update Integration Health panel with status, credential metadata, and sync timestamps.
- [x] Add component and integration tests for dashboard visibility.

## Validation

- [x] Tests confirm `not_connected` default for all connector methods.
- [x] Tests reject unofficial Zapier/webhook config.
- [x] Dashboard shows useful Nas status without token values.
- [x] `npm test`, lint, build, and e2e pass.

## Validator Notes - 2026-06-15

- Contract tests: `tests/unit/nas-connector-contract.test.ts` exercises all five `CommunityPlatformConnector` methods across six scenarios each.
- Dashboard tests: `tests/unit/integration-health-panel.test.tsx` and expanded `tests/integration/nas-connector.test.ts` health panel coverage.
- `NasConnector` accepts `persist: false` for unit/contract tests to avoid DB writes during method gating checks.
- Dashboard fields: status, configured/missing fields, `tokenConfigured`, `baseUrlHost`, last check, last successful check, last sync method/status, orders/members sync times, last sync error.
- Nas sync remains optional/informational; Rankhackers.io stays source of truth.
- Codex validation: targeted feature suite passed 84/84 tests across contract, sync, credential, integration, and dashboard panel coverage.
- Full validation passed: `npx prisma validate`, `npx prisma generate`, `npx prisma migrate status`, `npm test` (331/331), `npm run lint` (0 errors, 1 pre-existing QR image warning), `npm run build`, and `npm run test:e2e` (8/8).
- Live dashboard verification passed at `/dashboard`: Integration Health renders Nas status, credential metadata, last sync method/status, orders/members sync times, last sync error, and the source-of-truth note without secret-shaped values or browser console errors.

## Done Criteria

This feature is complete when Nas integration is test-covered and observable.
