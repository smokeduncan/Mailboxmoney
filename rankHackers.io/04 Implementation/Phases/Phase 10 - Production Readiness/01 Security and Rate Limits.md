# 01 Security And Rate Limits

## Objective

Harden the app before pilot use.

## Build Plan

- [ ] Add chat rate limits.
- [ ] Add Hermes action rate limits.
- [ ] Add upload validation.
- [ ] Protect dashboard routes.
- [ ] Review secret handling.

## Validation

- [ ] Anonymous abuse is rate-limited.
- [ ] Protected routes require auth.
- [ ] Uploads reject unsafe files.
- [ ] Secrets are not committed.

## Done Criteria

This feature is complete when common app-abuse paths have baseline protection.
