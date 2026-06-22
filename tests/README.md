# Tests

## Unit / component (Vitest)

```bash
npm test              # run all unit tests once
npm run test:watch    # watch mode
npm run env:check     # environment template only
```

Tests live in `tests/unit/`. `@/*` aliases resolve to `src/` via `vitest.config.ts`.

## E2E (Playwright)

First-time setup:

```bash
npx playwright install chromium
```

Run E2E (starts `npm run dev` automatically unless a server is already on port 3000):

```bash
npm run test:e2e
```

Override base URL:

```bash
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e
```
