# 02 Database Foundation

## Objective

Add Postgres and Prisma as the data foundation for users, reps, funnels, conversions, knowledge docs, Hermes, and integrations.

## Build Plan

- [x] Add `docker-compose.yml` with Postgres 16.
- [x] Install `prisma` and `@prisma/client`.
- [x] Run `npx prisma init`.
- [x] Add initial schema models from [[../../../03 Architecture/Data Model and API Surface|Data Model and API Surface]].
- [x] Include recursive sponsor relationship for team tree support.
- [x] Prepare pgvector support for `KnowledgeDoc` embeddings.

## Validation

- [x] Project-local Postgres starts on port `5434`.
- [x] `npx prisma validate` passes.
- [x] `npx prisma generate` passes.
- [x] Seed plan includes Benjamin Smokovich as default sponsor.

## Done Criteria

This feature is complete when Prisma can validate/generate and the database design supports Phase 3 through Phase 8.

## Validation Result

Status: complete.

Evidence:

- Project-local Postgres cluster exists in `.postgres-data/`.
- `.env` points to `postgresql://rankhackers:rankhackers@localhost:5434/rankhackers`.
- `npm run db:postgres:start` confirmed PostgreSQL is running on port `5434`.
- `docker-compose.yml` exists as an alternate Docker option.
- `prisma` and `@prisma/client` are installed at `6.19.3`.
- `npx prisma validate` passed.
- `npx prisma generate` passed.
- `npm run db:migrate` passed; migrations are in sync.
- `npm run db:seed` passed.
- `npm run lint` passed.
- `npm run build` passed.
- Prisma read-back confirmed Benjamin Smokovich exists with role `OWNER` and slug `benjamin-smokovich`.
- Prisma read-back confirmed Nas integration status is `not_connected`.

Notes:

- Local development uses project-owned Postgres on port `5434`, separate from system Postgres on `5432`.
- Prisma still warns that `package.json#prisma` seed config is deprecated for Prisma 7; this is tracked in the Decision Log.
