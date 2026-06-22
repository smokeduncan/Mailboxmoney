# 04 Approval Queue

## Objective

Let owners/admins approve or reject sensitive Hermes actions.

## Build Plan

- [x] Add `HermesApproval`.
- [x] Add approvals API.
- [x] Add approve endpoint.
- [x] Add reject endpoint.
- [x] Add dashboard approval UI.
- [x] Gate approve/reject decisions to the org owner.
- [x] Re-check policy before approval completion.

## Validation

- [x] Pending action appears in queue.
- [x] Approval records approver and timestamp.
- [x] Rejection records reason.
- [x] Approved action can execute once.
- [x] Non-owner reps cannot approve owner actions.
- [x] Missing rejection reason is rejected.
- [x] Already-decided approvals cannot be approved or rejected again.
- [x] Decided approvals leave the pending queue.
- [x] Blocked actions do not create approval rows.

## Implementation References

- `src/lib/hermes/approvals.ts`
- `src/app/api/hermes/approvals/route.ts`
- `src/app/api/hermes/approvals/[id]/approve/route.ts`
- `src/app/api/hermes/approvals/[id]/reject/route.ts`
- `src/components/dashboard/HermesPanels.tsx`
- `tests/integration/hermes-approvals.test.ts`

## Validator Notes

- Feature 04 is complete as a durable decision workflow.
- Approval currently marks the linked action `executed` because the v1 registry has no external side-effect executor yet.
- Rejection marks the linked action `failed` and stores the rejection reason in approval notes and action payload execution metadata.
- Approve/reject requests are owner-gated; non-owner reps can submit approval-required actions but cannot decide them.
- Feature 05 must turn these decisions into immutable audit events.

## Done Criteria

This feature is complete when sensitive actions wait for explicit human approval.

Status: **Complete and validated on 2026-06-12**.
