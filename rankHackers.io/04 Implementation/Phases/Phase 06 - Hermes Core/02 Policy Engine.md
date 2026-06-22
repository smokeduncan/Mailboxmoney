# 02 Policy Engine

## Objective

Decide whether Hermes actions are allowed, approval-required, or blocked.

## Build Plan

- [x] Add `evaluateHermesAction`.
- [x] Define forbidden action list.
- [x] Define approval-required action list.
- [x] Enforce revocation.
- [x] Enforce limits.

## Validation

- [x] SMS returns `approval_required`.
- [x] AI call returns `approval_required`.
- [x] Tree placement modification returns `blocked`.
- [x] Revoked owner returns `blocked`.

## Implementation References

- `src/lib/hermes/policy.ts` — core policy decision engine.
- `src/lib/hermes/policy-usage.ts` — owner-scoped daily usage from `HermesAction` rows.
- `src/lib/hermes/policy-service.ts` — rep/owner manifest lookup plus usage-aware evaluation.
- `src/app/api/hermes/policy/evaluate/route.ts` — authenticated dashboard policy API.
- `tests/unit/hermes-policy.test.ts` — allowed, approval-required, blocked, revocation, and limit cases.
- `tests/integration/hermes-policy-evaluate.test.ts` — policy API smoke coverage.

## Validator Notes

- Feature 02 is validated as the policy decision layer.
- Limits are enforceable against `HermesAction` usage rows and are now owner-scoped by `requestedBy`.
- Real action submission, approval records, and audit writes remain Feature 03 through Feature 05 responsibilities.
- A bulk outreach edge case was corrected so `currentUsage + requestedRecipients` cannot exceed the daily cap.

## Done Criteria

This feature is complete when every Hermes execution path is policy-gated.
