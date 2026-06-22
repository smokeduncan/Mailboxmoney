# 03 Action Registry

## Objective

Centralize every action Hermes can request.

## Build Plan

- [x] Define action types.
- [x] Add action request schema.
- [x] Add `POST /api/hermes/actions`.
- [x] Route all actions through policy.
- [x] Store pending, executed, and blocked action states.
- [x] Add `GET /api/hermes/actions` for owner-scoped action history.
- [x] Surface approval-required actions in the dashboard Hermes approvals panel.

## Validation

- [x] Unknown action types are rejected.
- [x] Allowed actions are recorded as `executed`.
- [x] Approval-required actions become pending approvals.
- [x] Blocked actions are recorded as `blocked` and do not create approval rows.
- [x] Dashboard action and approval panels are scoped by Hermes owner.
- [x] Invalid request payloads, invalid context shapes, and invalid policy modes are rejected.

## Implementation References

- `src/lib/hermes/registry.ts`
- `src/app/api/hermes/actions/route.ts`
- `src/lib/dashboard/panels.ts`
- `src/app/api/dashboard/panels/route.ts`
- `tests/unit/hermes-registry.test.ts`
- `tests/integration/hermes-actions.test.ts`

## Validator Notes

- Feature 03 is complete as a controlled action-submission registry.
- `allowed` actions are persisted as `executed`, but external side-effect execution remains intentionally out of scope until later Hermes execution features.
- `approval_required` actions create a pending `HermesApproval` and appear in the dashboard approvals panel.
- `blocked` actions are persisted for traceability but never create approval rows.
- `payload.ownerUserId` is used to scope action history, approval panels, and policy usage to the authenticated Hermes owner.

## Done Criteria

This feature is complete when Hermes can request actions through a controlled registry.

Status: **Complete and validated on 2026-06-12**.
