# 03 Environment Configuration

## Objective

Create a safe environment configuration template for local development and future deployment.

## Build Plan

- [x] Add `.env.example`.
- [x] Include database, OpenAI, product checkout, Twilio, default sponsor, and Nas official connector variables.
- [x] Exclude secrets from source control.
- [x] Document `NAS_PARTNER_API_ENABLED="false"` as the default.

## Validation

- [x] `.env.example` contains no real secrets.
- [x] Deprecated Nas webhook environment variables are not present.
- [x] Variables match [[../../../04 Implementation/Build Plan|Build Plan]].

## Done Criteria

This feature is complete when a developer can create `.env.local` from `.env.example` without asking what variables are needed.

## Validation Result

Status: complete.

Evidence:

- `.env.example` exists and documents local setup.
- `.env.example` uses project-local Postgres on port `5434`.
- `.env.example` includes `DATABASE_URL` and `SHADOW_DATABASE_URL`.
- `.env.example` includes `OPENAI_API_KEY`.
- `.env.example` includes `DEFAULT_SPONSOR_SLUG` and `PRODUCT_CHECKOUT_URL`.
- `.env.example` includes Twilio placeholders.
- `.env.example` includes official Nas connector placeholders.
- `.env.example` documents `NAS_PARTNER_API_ENABLED="false"`.
- `.gitignore` ignores `.env*` while allowing `.env.example`.
- `.gitignore` ignores `.postgres-data/` and `.postgres.log`.
- Deprecated Nas webhook variables are absent.
- Env variable safety check found no obvious real secrets.
- `npm run db:validate` passed.
- `npm run db:generate` passed.
- `npm run lint` passed.
- `npm run build` passed.

Notes:

- Build Plan was aligned to the validated project-local Postgres setup on port `5434`.
