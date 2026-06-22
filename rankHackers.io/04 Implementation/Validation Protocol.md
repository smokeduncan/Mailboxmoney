# Validation Protocol

## Purpose

Use this note to validate whether a phase or feature has been completely executed by design.

## Feature Validation Checklist

For every feature note:

- [ ] Objective is implemented.
- [ ] Every Build Plan item is complete.
- [ ] Every Validation item passes.
- [ ] Done Criteria is satisfied.
- [ ] Relevant tests are added or intentionally documented as not applicable.
- [ ] Obsidian tracking notes are updated.
- [ ] No known regression was introduced.

## Phase Validation Checklist

For every phase:

- [ ] Every feature note in the phase is complete.
- [ ] Phase Exit Criteria are complete.
- [ ] User-facing behavior matches requirements.
- [ ] Technical behavior matches architecture.
- [ ] Compliance and Hermes guardrails are respected.
- [ ] Testing evidence exists.
- [ ] [[../06 Tracking/Project Status|Project Status]] is updated.
- [ ] [[../06 Tracking/Decision Log|Decision Log]] is updated if decisions changed.
- [ ] [[../06 Tracking/Risk Register|Risk Register]] is updated if risks changed.

## Design Validation

Use when a phase changes UI:

- [ ] Layout matches design intent.
- [ ] Mobile layout works at 375px.
- [ ] Text does not overflow or overlap.
- [ ] Interactive controls are obvious and accessible.
- [ ] Loading, empty, error, and disabled states exist where needed.
- [ ] Visual design stays consistent with Rankhackers.io.

## Hermes Validation

Use when a phase touches automation:

- [ ] Action passes through Policy Engine.
- [ ] Sensitive action requires approval.
- [ ] Forbidden action is blocked.
- [ ] Audit log is written.
- [ ] Owner revocation is respected.
- [ ] Consent is checked for outreach.

## Integration Validation

Use when a phase touches external services:

- [ ] Integration is behind a connector interface.
- [ ] Missing credentials fail safely.
- [ ] Health status is visible.
- [ ] Errors are logged.
- [ ] No Zapier, scraping, hidden automation, or unofficial endpoints are used for Nas.

## Completion Statement Template

```text
Feature/Phase:
Status:
Evidence:
Tests Run:
Design Validation:
Compliance Validation:
Open Risks:
Next Step:
```
