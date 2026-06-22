# 03 Official Credentials

## Objective

Represent official Nas credential readiness safely through environment configuration — without Zapier, webhooks, scraping, or unofficial endpoints.

## Build Plan

- [x] Verify env handling for `NAS_API_BASE_URL`, `NAS_API_TOKEN`, `NAS_COMMUNITY_ID`.
- [x] Add `src/lib/integrations/nas-credentials.ts` validation helpers.
- [x] Add `GET /api/integrations/nas/credentials` (metadata only).
- [x] Update `POST /api/integrations/nas/connect` to return readiness metadata.
- [x] Persist only credential metadata on `IntegrationConnection.credentials` and `NasSyncState.state`.
- [x] Wire credential metadata into dashboard integration health (`tokenConfigured`, `baseUrlHost`).

## Validation

- [x] No credentials → `not_connected`.
- [x] Partial credentials → `misconfigured` with field lists, no token values.
- [x] Complete official credentials → `ready` and health check attempted.
- [x] Zapier/webhook/forbidden env keys rejected.
- [x] Tokens never appear in API, dashboard, logs, or persisted metadata.
- [x] `npm test`, lint, build, and e2e pass.

## Validator Notes - 2026-06-15

- Targeted validation passed: `npm test -- tests/unit/nas-credentials.test.ts tests/unit/nas-connector.test.ts tests/integration/nas-connector.test.ts tests/unit/env.test.ts tests/integration/dashboard-route.test.ts` ran 34/34 tests green.
- Full validation passed: `npx prisma validate`, `npx prisma generate`, `npx prisma migrate status`, `npm test` (276/276), `npm run lint`, `npm run build`, and `npm run test:e2e` (8/8).
- Live credential API verification passed: `GET /api/integrations/nas/credentials` returned `readiness: not_connected`, `tokenConfigured: false`, and no secret-shaped values.
- Live connect API verification passed: `POST /api/integrations/nas/connect` returned `manual_env_required` with safe readiness metadata and no secret-shaped values.
- Live dashboard verification passed: Integration Health renders Nas status and missing official env fields without bearer tokens, API keys, or secret-shaped values.
- Security hardening added during validation: `NAS_API_BASE_URL` must use `https`; plaintext `http` URLs are rejected before a token can be used.
- Known unrelated warning remains: `src/components/dashboard/QrManagementPanel.tsx` uses a plain `<img>` for the QR image, causing the existing Next.js optimization warning.

## Done Criteria

This feature is complete when official Nas credentials can be validated and represented safely without exposing secrets or blocking core app functionality.

## Notes

- v1 uses server env vars only; no browser-side credential storage.
- `NAS_API_BASE_URL` must be HTTPS because official health checks send bearer credentials.
- `tokenConfigured` is boolean metadata only — never the token value.
- Rankhackers.io remains source of truth for referrals, CRM, tree, and Hermes permissions.
