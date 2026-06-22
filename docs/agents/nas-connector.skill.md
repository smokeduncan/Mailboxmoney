# Nas Connector Skill

The Nas.com/Nas.io integration for Rankhackers.io must be implemented as an official connector, not as Zapier glue, webhook-only automation, scraping, or hidden browser control.

## Core Rule

Rankhackers.io owns referrals, QR links, sponsor attribution, CRM, compliance records, team tree, and Hermes permissions. Nas.com/Nas.io is an optional connected channel only.

## Allowed

- Use official Nas.com/Nas.io partner API access.
- Use official API token credentials when Nas provides them.
- Require HTTPS for `NAS_API_BASE_URL` before sending bearer credentials.
- Return `not_connected` when official credentials are missing.
- Keep all Nas logic inside `src/lib/integrations/`.
- Add health checks and contract tests for every supported Nas behavior.

## Forbidden

- Zapier as the core integration.
- Webhook-only glue as the core integration.
- Scraping Nas.com/Nas.io.
- Reverse-engineering private endpoints.
- Hidden browser automation.
- Treating Nas as source of truth for genealogy, referrals, CRM, attribution, compliance, or Hermes permissions.

## Connector Interface

Implement Nas through `CommunityPlatformConnector` in `src/lib/integrations/community-platform.ts`:

- `getHealth()`
- `createReferralDestination(input)`
- `getOrders(input?)`
- `getMembers(input?)`
- `syncLead(input)`

## Environment Variables

```text
NAS_API_BASE_URL=""
NAS_API_TOKEN=""
NAS_COMMUNITY_ID=""
```

Credential validation lives in `src/lib/integrations/nas-credentials.ts`. Public APIs expose metadata only (`tokenConfigured`, `baseUrlHost`, field lists) — never token values.
`NAS_API_BASE_URL` must use HTTPS because health checks and future sync methods send bearer credentials.

## Required Behavior

- `NasConnector` returns `not_connected` unless official credentials are configured.
- The app remains fully functional without Nas.
- Unsupported methods return safe `unsupported` results instead of throwing.
- Health responses must never expose `NAS_API_TOKEN` or other secrets.
- Every Nas sync operation must surface failures in integration health.
- Every external write must be auditable.
- Hermes cannot execute external Nas actions without owner approval.

## Implementation Files

- `src/lib/integrations/community-platform.ts` — connector interface and shared types
- `src/lib/integrations/nas-connector.ts` — official Nas connector
- `src/lib/integrations/redact.ts` — secret redaction for integration responses
- `GET /api/integrations/nas/health` — dashboard-safe health endpoint
- `GET /api/integrations/nas/credentials` — credential readiness metadata only
