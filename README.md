# Rankhackers.io

Compliant AI growth command center for network marketers — QR funnels, grounded chat, team-tree analytics, and permissioned automation via Hermes.

## Stack

| Layer | Technology |
| --- | --- |
| App | Next.js **16** (App Router), TypeScript, React 19 |
| Database | PostgreSQL 16+ with **pgvector**, Prisma **6.19** |
| Local DB | Project-local Postgres on port **5434** (no Docker required) |
| Tests | Vitest, React Testing Library, Playwright |

## Prerequisites

- **Node.js** 20+
- **PostgreSQL 17 client binaries** (for `initdb` / `pg_ctl`) — installed with [PostgreSQL for Windows](https://www.postgresql.org/download/windows/). Default path: `C:\Program Files\PostgreSQL\17\`
- **npm**

Docker is optional (see [Optional: Docker Postgres](#optional-docker-postgres)).

## Quick start

```bash
git clone <repo-url>
cd MailboxMoney
npm install
npm run db:setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

`npm run db:setup` creates a project-local Postgres cluster in `.postgres-data/`, runs migrations, and seeds **Benjamin Smokovich** as the default sponsor.

### Local database credentials (dev only)

| | |
|---|---|
| User | `rankhackers` |
| Password | `rankhackers` |
| Port | `5434` |
| Database | `rankhackers` |

## Environment variables

```bash
copy .env.example .env.local
```

Fill in API keys as you reach later phases. See `.env.example` for the full list (OpenAI, Twilio, Nas connector, etc.).

`npm run db:setup` writes `.env` and `.env.local` with database URLs. Prisma reads `.env`; Next.js reads `.env.local`.

Validate the template:

```bash
npm run env:check
```

## Database commands

| Command | Purpose |
| --- | --- |
| `npm run db:postgres:start` | Start project-local Postgres (port 5434) |
| `npm run db:postgres:stop` | Stop project-local Postgres |
| `npm run db:setup` | Reset cluster, migrate, and seed |
| `npm run db:migrate` | Run Prisma migrations (dev) |
| `npm run db:seed` | Seed default sponsor + sample data |
| `npm run db:validate` | Validate `prisma/schema.prisma` |
| `npm run db:generate` | Regenerate Prisma Client |
| `npm run db:fix-migrate` | Fix drift / permission issues and re-migrate |

## Test commands

| Command | Purpose |
| --- | --- |
| `npm test` | Unit + component tests (Vitest) |
| `npm run test:watch` | Vitest watch mode |
| `npm run test:e2e` | Playwright E2E (starts dev server) |
| `npm run test:e2e:install` | Install Chromium for Playwright (first time) |
| `npm run lint` | ESLint |
| `npm run build` | Production build |

See `tests/README.md` for more detail.

## Project tracking (Obsidian)

Planning, architecture, phase build plans, validation protocol, and status live in:

**[`rankHackers.io/00 Project Hub.md`](rankHackers.io/00%20Project%20Hub.md)**

Key tracking notes:

- [Project Status](rankHackers.io/06%20Tracking/Project%20Status.md) — where we are now
- [Phase Index](rankHackers.io/04%20Implementation/Phases/Phase%20Index.md) — build order
- [Validation Protocol](rankHackers.io/04%20Implementation/Validation%20Protocol.md) — how to mark features done
- [Cursor Codex Operating Rules](rankHackers.io/05%20Agent%20Ops/Cursor%20Codex%20Operating%20Rules.md) — Cursor builds, Codex validates

Design reference: [`design/rankhackers-io.html`](design/rankhackers-io.html)

## Optional: Docker Postgres

If you install [Docker Desktop](https://www.docker.com/products/docker-desktop/):

```bash
npm run db:setup:docker
```

Uses `docker-compose.yml` on host port **5433**. Update `.env` to match `.env.example` Docker comments.

## Project layout

```text
MailboxMoney/
  design/                 # Visual design reference (HTML)
  docs/                   # Specs, plans, agent skills
  prisma/                 # Schema, migrations, seed
  rankHackers.io/         # Obsidian project command center
  scripts/                # Local Postgres + DB setup (PowerShell)
  src/
    app/                  # Next.js App Router pages
    lib/                  # Shared modules (db, env)
  tests/
    unit/                 # Vitest tests
    e2e/                  # Playwright tests
```

## Build workflow

1. **Cursor** — implement feature notes in `rankHackers.io/04 Implementation/Phases/`
2. **Codex** — validate with `Validation Protocol.md`, update `Project Status.md`
3. Run `npm test`, `npm run build`, and phase-specific checks before marking a feature complete
