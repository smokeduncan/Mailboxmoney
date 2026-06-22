# 05 Audit Log And Revocation

## Objective

Make Hermes accountable and stoppable.

## Build Plan

- [x] Confirm/extend `HermesAuditLog` schema for `ownerUserId`, `actor`, `eventType`, `actionId`, `detail`, and timestamp.
- [x] Add centralized audit writer with payload redaction and size limits.
- [x] Log every policy decision from `evaluateHermesActionForRep`.
- [x] Log every action submission from `submitHermesAction`.
- [x] Log approval-created, approval-approved, and approval-rejected events.
- [x] Log blocked-at-approval-time policy rejections.
- [x] Log Hermes chat user/assistant turns with session context.
- [x] Add owner-scoped audit list endpoint.
- [x] Populate Recent Hermes actions with richer audit detail.
- [x] Add owner revocation control and revocation audit event.

## Validation

- [x] Allowed action writes audit event.
- [x] Approval-required action writes audit event.
- [x] Blocked action writes audit event.
- [x] Revocation prevents new execution.

## Validator Test Plan

### Unit Tests

- [x] Audit writer rejects unknown event types or normalizes them through a fixed event catalog.
- [x] Audit writer redacts secrets, API keys, access tokens, auth headers, and raw credentials from `detail`.
- [x] Audit writer truncates oversized summaries, payload snippets, and chat text without breaking JSON.
- [x] Audit detail builder includes `ownerUserId`, `repSlug`, `actionKey`, `decision`, `riskLevel`, `summary`, and `targetId` when available.
- [x] Audit detail builder supports `actionId: null` for chat/session/system events.

### Integration Tests

- [x] `POST /api/hermes/policy/evaluate` writes a `policy.decision` audit event with owner scope.
- [x] `POST /api/hermes/actions` for `content.draft` writes `policy.decision` and `action.submitted`/`action.executed` audit events.
- [x] `POST /api/hermes/actions` for `sms.send` writes `policy.decision`, `action.submitted`, and `approval.created`.
- [x] `POST /api/hermes/actions` for `genealogy.modify_placement` writes `policy.decision` and `action.blocked`, with no `approval.created`.
- [x] `POST /api/hermes/approvals/[id]/approve` writes `approval.approved` and records the resulting action status.
- [x] `POST /api/hermes/approvals/[id]/reject` writes `approval.rejected` with rejection reason metadata.
- [x] Approval-time policy block writes `approval.blocked_by_policy` and marks the action failed.
- [x] `GET /api/hermes/audit` returns only events for the authenticated owner's `ownerUserId`.
- [x] Non-owner or cross-owner audit access cannot see another owner's events.
- [x] Revoking Hermes writes `authorization.revoked` and later blocked submissions write a blocked audit event.

### Chat Audit Tests

- [x] `POST /api/hermes/chat` logs `chat.user_message` with session ID, rep slug, and safe message summary.
- [x] Streaming assistant completion logs `chat.assistant_message` with model/provider metadata and safe summary.
- [x] Gateway failure logs `chat.error` without leaking credentials or raw stack traces.
- [x] Chat approval events log `chat.approval_requested` when Hermes emits an approval request event.

### Dashboard/UI Tests

- [x] Recent Hermes actions display latest audit event, policy decision, action summary, actor, and timestamp.
- [x] Approved/rejected actions show approver/rejecter and decision note where available.
- [x] Audit list sorts newest-first and remains readable when detail is missing.
- [x] Dashboard refresh after approve/reject removes the pending approval and updates recent action detail.

### E2E Tests

- [x] Submit SMS action -> pending approval appears -> approve -> recent action shows approved/executed with audit detail.
- [x] Submit forbidden genealogy action -> blocked response -> recent action shows blocked policy reason.
- [x] Send Hermes dashboard chat message -> audit endpoint includes user/assistant chat events for that session.
- [x] Revoke Hermes -> submit sensitive action -> action is blocked and audit shows revocation enforcement.

### Security/Compliance Tests

- [x] Audit logs never persist `OPENAI_API_KEY`, dashboard access token, bearer token, cookies, or integration credentials.
- [x] Audit logs record policy/compliance notes for income, medical, guarantee, unsupported-claim, and bulk-outreach blocks.
- [x] Audit logs preserve consent-related context for SMS/AI-call actions without storing unnecessary personal data.
- [x] Audit log entries are append-only from public API paths; updates/deletes are not exposed through v1 endpoints.

## Implementation References

- `src/lib/hermes/audit.ts`
- `src/app/api/hermes/audit/route.ts`
- `src/lib/hermes/registry.ts`
- `src/lib/hermes/approvals.ts`
- `src/lib/hermes/authorization.ts`
- `src/app/api/hermes/chat/route.ts`
- `src/lib/dashboard/panels.ts`
- `tests/unit/hermes-audit.test.ts`
- `tests/integration/hermes-audit.test.ts`
- `tests/integration/hermes-chat-route.test.ts`

## Validator Notes

- Validated on 2026-06-12.
- Added regression coverage so Hermes chat gateway failures write `chat.error` audit events.
- Hardened `ensureHermesAuthorization` against parallel upsert races.
- Made `prisma/seed.ts` import-safe so tests can import `DEFAULT_SPONSOR_SLUG` without running the seeder.
- Full validation: Hermes suite 65/65, full Vitest suite 197/197, Prisma validate/generate, lint, production build, and Playwright E2E all passed.

## Done Criteria

Complete and validated. Hermes activity is traceable, owner-scoped, redacted, append-only through public APIs, and revocable.

## Cursor Build Prompt

Build Phase 6 Feature 05 — Audit Log and Revocation.

Implement centralized Hermes audit logging for policy decisions, action submissions, approval creation, approval decisions, blocked actions, revocation changes, and Hermes chat turns. Keep the audit trail owner-scoped, redacted, append-only through public APIs, and visible in Recent Hermes actions. Do not add external action execution yet.
