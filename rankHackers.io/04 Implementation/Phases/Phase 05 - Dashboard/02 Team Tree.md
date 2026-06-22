# 02 Team Tree

## Objective

Render the rep downline tree with conversion and volume metrics.

## Build Plan

- [x] Add `GET /api/dashboard/tree`.
- [x] Build recursive tree query from sponsor relationships.
- [x] Aggregate node metrics.
- [x] Create expandable `TeamTree`.
- [x] Add per-node signups, volume, and sale value.

## Validation

- [x] Seeded hierarchy renders correctly.
- [x] Expand/collapse works.
- [x] Metrics are attributed to the correct node.
- [x] Hermes cannot modify tree placement.

## Done Criteria

This feature is complete when downline structure and performance are visible.
