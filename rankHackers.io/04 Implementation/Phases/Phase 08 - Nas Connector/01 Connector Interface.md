# 01 Connector Interface

## Objective

Create a reusable interface for community/product platform connectors.

## Build Plan

- [ ] Add `CommunityPlatformConnector`.
- [ ] Define `getHealth`.
- [ ] Define `createReferralDestination`.
- [ ] Define `getOrders`.
- [ ] Define `getMembers`.
- [ ] Define `syncLead`.

## Validation

- [ ] Interface compiles.
- [ ] Future platforms can implement the same contract.
- [ ] Core app depends on interface, not Nas internals.

## Done Criteria

This feature is complete when integration logic has a stable contract.
