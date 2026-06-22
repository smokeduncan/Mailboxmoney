# Build Plan

## Build Strategy

Build in thin vertical slices. The first visible win is the marketing site, but the first business-value win is the QR funnel with sponsor attribution. Do not build paid ads, deep Nas sync, or autonomous outreach before compliance and Hermes policy controls exist.

## Target Stack

- Next.js 16 App Router
- TypeScript
- Prisma
- Project-local Postgres on port `5434`; Docker remains optional
- pgvector for embeddings
- OpenAI API for chat and embeddings
- Vitest for unit tests
- Playwright for E2E and visual smoke tests
- Twilio for voice in v1, behind approval and consent gates

## Initial Commands

```bash
npx create-next-app@latest . --typescript --eslint --app --src-dir --import-alias "@/*" --use-npm --no-tailwind
npm i prisma @prisma/client
npx prisma init
npm i -D vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom jsdom @playwright/test
npm i qrcode
```

## Environment Variables

```text
DATABASE_URL="postgresql://rankhackers:rankhackers@localhost:5434/rankhackers"
SHADOW_DATABASE_URL="postgresql://rankhackers:rankhackers@localhost:5434/rankhackers_shadow"
OPENAI_API_KEY=""
DEFAULT_SPONSOR_SLUG="benjamin-smokovich"
PRODUCT_CHECKOUT_URL=""
TWILIO_ACCOUNT_SID=""
TWILIO_AUTH_TOKEN=""
TWILIO_PHONE_NUMBER=""
NAS_API_BASE_URL=""
NAS_CLIENT_ID=""
NAS_CLIENT_SECRET=""
NAS_PARTNER_API_ENABLED="false"
```

## Local Database

Default local development uses a project-owned PostgreSQL cluster in `.postgres-data/`.

```bash
npm run db:postgres:start
npm run db:postgres:stop
npm run db:setup
```

Credentials are local-dev only:

```text
User: rankhackers
Password: rankhackers
Host: localhost
Port: 5434
Database: rankhackers
Shadow database: rankhackers_shadow
```

Docker is available as an optional path through `docker-compose.yml`, but it is not the default local development database.

## Build Order

1. Scaffold app and tooling.
2. Port design tokens and marketing shell.
3. Add Prisma schema and seed data.
4. Add rep funnel and QR generation.
5. Add chat shell and conversion routing.
6. Add RAG and compliance constraints.
7. Add dashboard tree and KPIs.
8. Add Advanced CRM Intelligence for structured conversation capture, lead scoring, pipeline stages, tasks, consent state, and next-best actions.
9. Add Hermes policy, approvals, and audit.
10. Add follow-up and AI voice.
11. Add Nas connector.
12. Add campaign studio.
13. Harden for pilot.

## Validation Commands

```bash
npm test
npx playwright test
npx prisma validate
npx prisma migrate deploy
npm run build
```

## Build Guardrails

- Do not add Zapier as a core integration.
- Do not add Nas scraping or hidden automation.
- Do not let Hermes execute sensitive actions without approval.
- Do not add SMS or AI calls without consent tracking.
- Do not make unsupported MLM income, lifestyle, or product claims.
- Do not infer protected or sensitive traits from chat.
- Do not recommend outbound contact unless the lead has consent for that channel.
