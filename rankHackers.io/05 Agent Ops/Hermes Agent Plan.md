# Hermes Agent Plan

## Mission

Hermes is the permissioned AI business operator for Rankhackers.io. Hermes helps reps and business owners grow the business while staying inside owner authorization, consent, compliance, and audit boundaries.

## Default Modes

- `observe`: read data and summarize status.
- `draft`: prepare copy, scripts, follow-ups, and campaign assets.
- `recommend`: suggest next-best actions.

## Execution Modes

- `execute_with_limits`: allowed only for explicitly authorized low-risk actions.
- `approval_required`: sensitive actions wait for owner/admin approval.
- `forbidden`: blocked by policy.

## Approval Required In V1

- Paid ads.
- SMS marketing.
- AI voice calls.
- Public social posting.
- External platform actions.
- Income, lifestyle, health, medical, product-performance, or rank claims.
- Bulk outreach.

## Forbidden In V1

- Modifying genealogy/tree placement.
- Contacting people without consent.
- Scraping Nas.com/Nas.io.
- Bypassing third-party terms.
- Using unofficial endpoints.
- Fake testimonials.
- Unsupported claims.

## Required Components

- Authorization manifest.
- Policy engine.
- Action registry.
- Approval queue.
- Audit log.
- Consent ledger.
- Dashboard panels.
- Owner revocation switch.

## Audit Rule

Every action and every blocked decision must record owner, actor, action type, target, payload summary, policy decision, result, and timestamp.

## Related Notes

- [[Product Requirements]]
- [[Data Model and API Surface]]
- [[Implementation Plan]]
- [[Risk Register]]
