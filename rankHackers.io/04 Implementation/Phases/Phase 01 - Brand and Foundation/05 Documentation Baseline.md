# 05 Documentation Baseline

## Objective

Create run instructions and keep Obsidian tracking aligned with the build.

## Build Plan

- [x] Add `README.md`.
- [x] Include local setup commands.
- [x] Link to Obsidian project hub.
- [x] Update [[../../../06 Tracking/Project Status|Project Status]] after scaffold completion.
- [x] Add any new decisions to [[../../../06 Tracking/Decision Log|Decision Log]].

## Validation

- [x] README setup commands work in order.
- [x] Project Status reflects actual build state.
- [x] Source Map links to new app files after scaffold.

## Done Criteria

This feature is complete when a new builder can start the app using README and Obsidian notes only.

## Validation Result

Status: complete.

Evidence:

- `README.md` documents Rankhackers.io purpose, stack, prerequisites, quick start, local database credentials, env vars, database commands, test commands, Obsidian tracking, optional Docker path, project layout, and build workflow.
- README reflects Next.js 16, React 19, Prisma 6.19, project-local Postgres on port `5434`, Vitest, React Testing Library, and Playwright.
- README links to the Obsidian project hub, Project Status, Phase Index, Validation Protocol, and Cursor/Codex operating rules.
- [[../../../07 Source References/Source Map|Source Map]] lists new app files, scripts, tests, Prisma files, and local development defaults.
- [[../../../06 Tracking/Project Status|Project Status]] reflects Phase 1 completion and points to Phase 2.
- `npm test` passed: 2 files, 5 tests.
- `npm run env:check` passed: 1 file, 4 tests.
- `npm run lint` passed.
- `npm run test:e2e` passed: 1 Chromium test.
- `npm run build` passed on Next.js 16.2.7.

Notes:

- Phase 1 is complete after this feature.
