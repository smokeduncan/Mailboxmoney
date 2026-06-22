# 04 Test Tooling

## Objective

Add the test foundation before app features begin.

## Build Plan

- [x] Install Vitest and React Testing Library.
- [x] Add `vitest.config.ts`.
- [x] Add `npm test` script.
- [x] Install Playwright.
- [x] Add first smoke test placeholder.

## Validation

- [x] `npm test` runs.
- [x] `npx playwright test` can run after dev server is available.
- [x] Test aliases resolve `@/*`.

## Done Criteria

This feature is complete when unit tests and E2E tests have runnable commands.

## Validation Result

Status: complete.

Evidence:

- `vitest.config.ts` exists with jsdom environment, React plugin, setup file, unit test include pattern, and `@/*` alias to `src`.
- `tests/setup.ts` loads `@testing-library/jest-dom/vitest`.
- `playwright.config.ts` exists and starts `npm run dev` automatically.
- `tests/unit/home.test.tsx` verifies the scaffold home page renders Rankhackers.io content.
- `tests/unit/env.test.ts` verifies the environment template and proves `@/*` alias resolution through `@/lib/env`.
- `tests/e2e/smoke.spec.ts` verifies the home page title and scaffold heading.
- `tests/README.md` documents unit and E2E usage.
- `npm test` passed: 2 files, 5 tests.
- `npm run test:e2e` passed: 1 Chromium test.
- `npm run lint` passed.
- `npm run build` passed.
- `npm run db:validate` passed.

Notes:

- Playwright reuses an existing local dev server outside CI and starts `npm run dev` when needed.
