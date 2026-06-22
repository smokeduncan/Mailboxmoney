# 01 Authorization Manifest

## Objective

Store each owner's Hermes permissions, limits, compliance settings, integrations, and revocation state.

## Build Plan

- [x] Add `HermesAuthorization`.
- [x] Add `GET/PUT /api/hermes/authorization`.
- [x] Define default observe/draft/recommend permissions.
- [x] Add owner-controlled limits.
- [x] Add revocation state.

## Validation

- [x] New owner gets safe defaults.
- [x] Revoked manifest disables execution.
- [x] Invalid permissions are rejected.

## Done Criteria

This feature is complete when Hermes permissions are explicit and editable.
