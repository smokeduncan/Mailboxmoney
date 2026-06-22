# 01 Connector Foundation

## Objective

Create the safe foundation for an optional official Nas.com/Nas.io connector without making Rankhackers.io dependent on Nas.

## Build Plan

- [x] Add `CommunityPlatformConnector` interface in `src/lib/integrations/community-platform.ts`.
- [x] Implement `NasConnector` in `src/lib/integrations/nas-connector.ts`.
- [x] Add secret redaction helper in `src/lib/integrations/redact.ts`.
- [x] Wire Nas health into dashboard Integration Health panel.
- [x] Add `GET /api/integrations/nas/health`.
- [x] Add `POST /api/integrations/nas/connect` placeholder (`manual_env_required`).
- [x] Extend integration models (`ExternalEvent.externalId`, `NasSyncState` sync metadata).
- [x] Document agent rules in `docs/agents/nas-connector.skill.md`.

## Validation

Validated by Codex on 2026-06-14:

- [x] Nas connector returns `not_connected` with no env credentials.
- [x] Nas connector rejects Zapier/webhook/unofficial config.
- [x] Health response redacts credentials.
- [x] Unsupported connector methods return safe `unsupported`.
- [x] Official config path builds requests only against `NAS_API_BASE_URL`.
- [x] No token appears in thrown errors or JSON responses.
- [x] `GET /api/integrations/nas/health` returns `not_connected` without credentials.
- [x] Dashboard integration health includes Nas.
- [x] Mocked credentials return connected/error safely.
- [x] Connect route never returns secrets.
- [x] `npm test`, lint, build, and e2e pass.

## Done Criteria

This feature is complete when Nas has a typed official connector foundation, safe health reporting, and the app remains fully functional with Nas disconnected.

## Notes

- Rankhackers.io remains source of truth for referrals, QR, attribution, CRM, tree, consent, Hermes permissions, and compliance logs.
- Sync methods (`getOrders`, `getMembers`, `syncLead`, `createReferralDestination`) return `unsupported` in v1.
- No Zapier, scraping, webhook glue, or unofficial endpoints.

## Validator Notes - 2026-06-14

- Targeted Nas suite passed: `tests/unit/nas-connector.test.ts`, `tests/integration/nas-connector.test.ts`, env tests, and dashboard health tests.
- Full stack passed: Prisma validate/generate/migrate status, `npm test` (263 tests), lint (0 errors, 1 existing QR warning), build, and Playwright E2E.
- Live dashboard verification shows `Integration health` with `nas not_connected`, no secret/token text, and no browser console errors.
