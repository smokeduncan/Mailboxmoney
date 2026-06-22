# Project Status

## Snapshot

- Date updated: 2026-06-17
- Overall status: **Phase 09 Feature 02 validated** — Campaign Studio can generate compliant draft assets from the dashboard and save them as `needs_review` without publishing, sending, ad launch, Nas sync, or Hermes execution.
- Current phase: **Phase 9 — Campaign Studio**
- Current priority: Build Phase 9 Feature 03 — Compliance Review.
- Main blocker: none for foundation work.

## Phase 1 Features (complete)

| Feature | Status | Evidence |
| --- | --- | --- |
| 01 App Scaffold | Complete | Next.js 16.2.7, `npm run dev` / build / lint pass |
| 02 Database Foundation | Complete | Prisma schema, migrate, seed on port 5434 |
| 03 Environment Configuration | Complete | `.env.example`, `src/lib/env.ts`, `npm run env:check` |
| 04 Test Tooling | Complete | Vitest + RTL + Playwright; `npm test`, `npm run test:e2e` |
| 05 Documentation Baseline | Complete | `README.md`, Source Map, this status note |

## Phase Status

| Phase | Name | Status | Notes |
| --- | --- | --- | --- |
| 0 | Project Organization | Complete | Obsidian project folder, phase folders, feature build plans, validation protocol. |
| 1 | Brand + Foundation | **Complete** | Scaffold, Prisma/Postgres 5434, env, tests, README. |
| 2 | Marketing Site | **Complete** | Design tokens, nav/hero, carousel, sections, mobile nav, Playwright smoke. |
| 3 | QR Funnel MVP | **Complete** | Rep profiles, QR generation, funnel route, chat shell, and conversion routing validated. |
| 4 | RAG + Compliance | Complete | Grounded chat + rebuttal engine validated. |
| 5 | Dashboard | **Complete** | KPIs, tree, CRM, QR, calls/rebuttals/approvals/health panels; Advanced CRM Intelligence validated. |
| 6 | Hermes Core | **Complete** | Authorization manifest, policy engine, action registry, approval queue, audit log/revocation, and dashboard chat validated. |
| 7 | Follow-Up + AI Voice | **Complete** | Consent ledger, nurture scheduler, email/SMS gates, AI voice drafts, and call outcomes validated. |
| 8 | Nas Connector | **Complete** | Connector foundation, health, credentials, sync methods, contract tests, and dashboard visibility validated. |
| 9 | Campaign Studio | **In progress** | Feature 01 and Feature 02 validated; Feature 03 Compliance Review is next. |
| 10 | Production Readiness | Not Started | Security, monitoring, acceptance hardening. |

## Next Actions

1. Build [[../04 Implementation/Phases/Phase 09 - Campaign Studio/03 Compliance Review|Phase 09 Feature 03 — Compliance Review]]: risky claim detection, required disclosures, reviewer notes, and approved/needs-edits/blocked decisions.

## How To Answer "Where Are We?"

Rankhackers.io has a working **Next.js 16** foundation, a **full marketing landing page**, a validated **QR Funnel MVP**, **grounded RAG chat**, and a **Master Dashboard** at `/dashboard`.

Phase 4 Feature 05 is validated: common objections match rebuttals via `POST /api/rebuttals/match`, usage counts increment, and funnel chat injects matched scripts into grounded prompts.

Phase 5 is validated: `/dashboard` shows live KPIs, expandable team tree, lead CRM, QR management, AI calls summary, rebuttal library, Hermes panels, and Nas integration health. Login uses rep slug cookie auth with optional `DASHBOARD_ACCESS_TOKEN`.

Phase 05 Feature 06 is validated: chat creates structured CRM lead profiles with volunteered identity, intent, stage, objections, interest signals, consent state, risk flags, summaries, tasks, lead scores, and next-best-action recommendations.

Phase 06 is complete: [[../04 Implementation/Phases/Phase 06 - Hermes Core/01 Authorization Manifest|Feature 01 — Authorization Manifest]], [[../04 Implementation/Phases/Phase 06 - Hermes Core/02 Policy Engine|Feature 02 — Policy Engine]], [[../04 Implementation/Phases/Phase 06 - Hermes Core/03 Action Registry|Feature 03 — Action Registry]], [[../04 Implementation/Phases/Phase 06 - Hermes Core/04 Approval Queue|Feature 04 — Approval Queue]], [[../04 Implementation/Phases/Phase 06 - Hermes Core/05 Audit Log and Revocation|Feature 05 — Audit Log and Revocation]], and [[../04 Implementation/Phases/Phase 06 - Hermes Core/06 Dashboard Chat|Dashboard Chat]] are validated.

Hermes dashboard chat is live at `/dashboard`: login with the rep slug and dashboard token, ask Hermes for a project summary, and the UI streams the answer from the local Hermes gateway. Session continuity restores `Session active` after reload, and `New session` resets the chat state.

Feature 02 Policy Engine is validated: `evaluateHermesAction` returns allowed, approval-required, or blocked decisions; forbidden actions are blocked; revocation blocks all actions; owner-scoped daily usage limits are enforced; and `POST /api/hermes/policy/evaluate` exposes the decision layer for authenticated dashboard/Hermes callers.

Feature 03 Action Registry is validated: `POST /api/hermes/actions` runs policy before persistence, records allowed actions as `executed`, creates pending approval rows for sensitive actions, records blocked actions without approvals, and exposes owner-scoped action history through `GET /api/hermes/actions`.

Feature 04 Approval Queue is validated: pending sensitive actions appear in the queue, only owners can approve/reject, approvals record approver/timestamp, rejections record reason, decided approvals leave the pending queue, and blocked actions remain non-approvable.

Feature 05 Audit Log and Revocation is validated: policy decisions, action submissions, approvals, rejections, blocked actions, revocation changes, and Hermes chat turns write owner-scoped, redacted audit entries. `GET /api/hermes/audit` is owner-scoped, Recent Hermes actions include audit detail, and revocation blocks future actions.

Phase 07 Feature 01 is validated: `ConsentRecord` now tracks lead/session, rep scope, channel, source, captured text/context, recorded-by metadata, revocation, and timestamps. Follow-up scheduling blocks email, SMS, and AI voice without active consent, Hermes execute-mode outreach checks scoped consent, and cross-owner session consent cannot unlock another owner's Hermes action.

Phase 07 Feature 02 is validated: `FollowUpJob` now supports nurture sequence metadata, `scheduleNurtureSequence` creates 1h/24h/72h/7d jobs, CRM sync can auto-schedule nurture leads, cron processing requires `CRON_SECRET`, and pending jobs execute only after consent and Hermes policy checks. Concurrent processors cannot double-process the same job.

Phase 07 Feature 05 is validated (2026-06-13): approved AI call drafts can be started (`in_progress`), completed with disposition/duration/transcript/rebuttal metadata, failed, or cancelled — all without Twilio or live dialing. Outcome recording writes Hermes audit events, increments rebuttal usage, and creates follow-up tasks when a next step is provided. `/api/calls` routes enforce dashboard auth and org scoping; the AI calls panel surfaces outcomes in the dashboard. Evidence: 252 unit/integration tests, 11 call-outcome tests, 8 e2e tests, Prisma validate/generate/migrate status, lint, build, and live dashboard verification.

Phase 08 Feature 01 is validated (2026-06-14): `CommunityPlatformConnector` and `NasConnector` live under `src/lib/integrations/`. Health is exposed at `GET /api/integrations/nas/health` and in the dashboard Integration Health panel. Unsupported sync methods return safe `unsupported` results. Credentials use `NAS_API_BASE_URL`, `NAS_API_TOKEN`, and `NAS_COMMUNITY_ID` only — no Zapier, webhooks, scraping, hidden automation, or unofficial endpoints. Evidence: targeted Nas tests, 263 full tests, Prisma validate/generate/migrate status, lint, build, Playwright E2E, and live dashboard health verification.

Phase 08 Feature 02 is validated (2026-06-15): Nas health distinguishes `not_connected`, `misconfigured`, `connected`, `error`, and `unsupported`. Health responses include configured/missing field lists and `lastSuccessfulCheckAt` without exposing secrets. Snapshots persist to `IntegrationConnection` and `NasSyncState`; the dashboard Integration Health panel shows missing fields and last check time. Evidence: 26 targeted Nas/dashboard/env tests, 268 full tests, Prisma validate/generate/migrate status, lint, build, 8 e2e tests, and live dashboard verification.

Phase 08 Feature 03 is validated (2026-06-15): official Nas credentials are represented through server-only env metadata, `GET /api/integrations/nas/credentials` exposes readiness without token values, `POST /api/integrations/nas/connect` returns safe manual env guidance, and persisted metadata stores only booleans/field names/host. `NAS_API_BASE_URL` is HTTPS-only so bearer credentials are never sent over plaintext HTTP. Evidence: 34 targeted Nas credential/connector/dashboard tests, 276 full tests, Prisma validate/generate/migrate status, lint, build, 8 e2e tests, live credential API check, live connect API check, and live dashboard verification.

Phase 08 Feature 04 is validated (2026-06-15): `createReferralDestination`, `getOrders`, `getMembers`, and `syncLead` gate on credential readiness (`not_connected`, `misconfigured`, `ready`), return `unsupported` for unavailable official endpoints, redact tokens from errors and persisted metadata, and write sync outcomes to `IntegrationConnection` and `NasSyncState` without secrets. Validation hardening added persistence for early credential failures and `unsupported` endpoint results, plus success mapping coverage for orders, members, leads, and referral destinations. Rankhackers.io remains source of truth for referrals, CRM, tree, attribution, compliance, and Hermes permissions. Evidence: 46 targeted Nas sync/connector/credential tests, 298 full tests, Prisma validate/generate/migrate status, lint, build, and 8 e2e tests.

Phase 08 Feature 05 is validated (2026-06-15): contract tests cover all `CommunityPlatformConnector` methods across `not_connected`, `misconfigured`, forbidden config, `unsupported`, mocked success, and redacted errors. Dashboard Integration Health shows Nas status, credential fields, `tokenConfigured`, `baseUrlHost`, health/sync timestamps, last sync method/status, orders/members sync times, and last sync error without exposing tokens. Health persistence merges with sync metadata instead of overwriting it. Evidence: 84 targeted Feature 05 tests, 331 full tests, Prisma validate/generate/migrate status, lint, build, 8 e2e tests, and live dashboard verification.

Phase 09 Feature 01 is validated (2026-06-16): `CampaignAsset` stores title, asset type, content, target audience, funnel/rep context, and compliance status with owner/rep scoping. Service layer supports create/list/update/archive with `CampaignAssetRevision` audit history. Dashboard-auth API routes and Campaign Studio panel provide storage-only management — no publishing, sending, ad launches, or Hermes execution. Evidence: 12 targeted campaign tests, 338 full tests, Prisma validate/generate/migrate status, lint, build, 8 e2e tests, live dashboard verification, and live API create/update/archive verification.

Phase 09 Feature 02 backend/API is validated (2026-06-16): content generation supports `post`, `ad`, `email`, `sms`, `script`, and `landing_copy` draft variants; grounds prompts in approved sources; blocks unsafe income/rank/health/medical/guarantee/easy-money claims; stores generated assets as `needs_review`; records generation inputs/source summaries/safety decisions in `CampaignAssetRevision`; and never sends, publishes, launches ads, calls Nas, or invokes Hermes execution. Codex added atomic safety so if any generated variant is unsafe, no generated drafts persist. Evidence: 30 targeted generation/assets tests, 364 full tests, Prisma validate/generate/migrate status, lint, build, 8 e2e tests, and live API smoke/cleanup.

Troubleshooting sweep is complete (2026-06-16): fixed dashboard login by replacing hydration-dependent submit handling with a server-action form; restored empty `vitest.config.ts` so aliases/setup/exclusions work; restored empty `src/lib/sponsor.ts` and AI call start route; converted QR preview to `next/image`; added canvas test setup stubs; added dashboard login E2E coverage; and removed the high-severity `esbuild` audit issue via safe `npm audit fix`. Evidence: `npm test` 349/349, `npm run lint` clean, `npm run build` clean, `npm run test:e2e` 9/9, Prisma validate/migrate status pass, high-severity audit pass, and live smoke pass for home, funnel, QR, login/session, dashboard KPIs, Nas health, campaign assets, and Hermes policy.

Last-feature revalidation passed (2026-06-17): focused tests for Hermes policy helpers, Nas connector, sponsor fallback, AI call outcome routes, home, and QR passed 26/26; dashboard login E2E passed; full `npm test` passed 354/354; `npm run lint`, `npm run build`, `npm run test:e2e`, Prisma validate, Prisma migrate status, high-severity audit, and live route/API smoke all passed.

Known caveat after sweep: `npm audit --audit-level=high` passes, but `npm audit` still reports a moderate PostCSS advisory through Next.js 16.2.7. The suggested `npm audit fix --force` would downgrade Next to 9.3.3, so it is intentionally not applied.

Phase 09 Feature 02 is validated (2026-06-17): Campaign Studio dashboard generation controls collect goal, tone, audience, asset type, and variant count; call `POST /api/campaign/generate`; persist generated assets as `needs_review`; show blocked-claim errors safely; and keep the feature draft-only with no send/publish/ad-launch/Nas/Hermes execution. Validator fix: dashboard login now works in local no-token mode, and E2E covers that path. Evidence: 34 targeted generation tests, 360 full tests, Prisma validate/migrate status, lint, build, 10 e2e tests, direct API smoke, live dashboard generation smoke, and smoke asset cleanup. The next build queue item is Phase 09 Feature 03 — Compliance Review.

## Quick commands

```bash
npm run db:postgres:start   # if DB stopped
npm run dev
npm test
npm run build
```
