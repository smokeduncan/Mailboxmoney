# Implementation Plan

## Phase 0 - Project Organization

Status: complete.

- [x] Create Obsidian project folder.
- [x] Add project hub.
- [x] Add strategy, requirements, architecture, implementation, build, agent, and tracking notes.
- [x] Preserve canonical plan in [[Full App Planning Document]].
- [x] Create phase folders and feature-level build plans.

## Phase Buildout Index

Use [[Phases/Phase Index]] for phase folders, feature build plans, and validation status.

## Phase 1 - Brand And Foundation

Status: not started.

- [ ] Confirm all product references use Rankhackers.io.
- [x] Scaffold Next.js 16 App Router with TypeScript.
- [ ] Add ESLint, test runner, and baseline scripts.
- [ ] Add Postgres Docker setup.
- [ ] Add Prisma and initial schema.
- [ ] Add `.env.example` with Rankhackers database and connector variables.
- [ ] Add auth strategy placeholder.
- [ ] Add README run instructions.

Exit criteria:

- App starts locally.
- Database container runs.
- Prisma client generates.
- Test command runs.

## Phase 2 - Marketing Site

Status: not started.

- [ ] Port design tokens from `design/rankhackers-io.html`.
- [ ] Build nav and hero.
- [ ] Build platform carousel.
- [ ] Build intro, how-it-works, features, dashboard preview, testimonials, CTA, and footer.
- [ ] Add mobile nav.
- [ ] Add Playwright visual smoke test.

Exit criteria:

- Landing page matches design reference closely.
- Mobile layout works.
- Hero and nav smoke tests pass.

## Phase 3 - QR Funnel MVP

Status: not started.

- [ ] Add rep profile model and seed Benjamin Smokovich.
- [ ] Add `/r/[slug]` funnel route.
- [ ] Add QR generation endpoint.
- [ ] Add chat UI shell.
- [ ] Add conversion actions for buy, join, book, nurture.
- [ ] Add sponsor resolution fallback.

Exit criteria:

- Rep can share a QR/referral URL.
- Prospect can open funnel and create a session.
- Conversion stores sponsor attribution.

## Phase 4 - RAG And Compliance

Status: not started.

- [ ] Add knowledge upload for text/Markdown first.
- [ ] Add chunking and embeddings with pgvector.
- [ ] Add grounded chat prompt.
- [ ] Add intent classification.
- [ ] Add rebuttal matching.

Exit criteria:

- Chat answers from approved content.
- Unsupported claims are blocked.
- Objections map to approved rebuttals.

## Phase 5 - Dashboard

Status: validated with extension queued.

- [ ] Add KPI API.
- [ ] Add team tree API.
- [ ] Add dashboard UI.
- [ ] Add lead CRM view.
- [ ] Add QR management view.
- [ ] Add calls, rebuttals, Hermes, and integration panels.
- [ ] Add Advanced CRM Intelligence for conversation capture, lead scoring, pipeline stages, tasks, summaries, consent state, attribution, and next-best actions.

Exit criteria:

- Seeded tree and metrics render.
- Dashboard shows calls/rebuttals/approvals/integration health sections.
- CRM captures only volunteered or clearly implied lead details and blocks outbound recommendations without consent.

## Phase 6 - Hermes Core

Status: not started.

Dependency: build and validate Phase 05 Feature 06 Advanced CRM Intelligence first.

- [ ] Add Hermes authorization model.
- [ ] Add policy engine.
- [ ] Add action registry.
- [ ] Add approval queue.
- [ ] Add audit log.
- [ ] Add owner revocation controls.
- [ ] Add Hermes dashboard panels.

Exit criteria:

- Observe/draft/recommend actions work.
- Sensitive actions become pending approvals.
- Forbidden actions are blocked.
- Audit events are written.

## Phase 7 - Follow-Up And AI Voice

Status: not started.

- [ ] Add consent ledger.
- [ ] Add nurture schedule jobs.
- [ ] Gate email/SMS/voice through consent and Hermes policy.
- [ ] Add Twilio voice scheduling stub.
- [ ] Add call outcome and transcript summary storage.
- [ ] Show call outcomes in dashboard.

Exit criteria:

- Nurture sequence schedules.
- SMS/voice require approval and consent.
- Calls and outcomes are visible in dashboard.

## Phase 8 - Nas Connector

Status: not started.

- [ ] Add `CommunityPlatformConnector`.
- [ ] Add `NasConnector`.
- [ ] Add health endpoint.
- [ ] Add connect endpoint for official credentials.
- [ ] Add contract tests.
- [ ] Show Nas status in dashboard.

Exit criteria:

- Nas returns `not_connected` by default.
- App does not depend on Nas.
- No Zapier/webhook/scraping path exists.

## Phase 9 - Campaign Studio

Status: not started.

- [ ] Add campaign asset model.
- [ ] Generate compliant post/ad/email/SMS drafts.
- [ ] Add compliance review and owner approval.
- [ ] Add export/copy workflow.
- [ ] Prepare future ad platform connector boundaries.

Exit criteria:

- Reps can create approved campaign drafts.
- Public posting and ad launch remain approval-required.

## Phase 10 - Production Readiness

Status: not started.

- [ ] Add rate limits.
- [ ] Add monitoring/error logging.
- [ ] Add audit retention policy.
- [ ] Run security review.
- [ ] Run compliance review.
- [ ] Run full acceptance test suite.
- [ ] Finalize README.

Exit criteria:

- MVP acceptance criteria are complete.
- Known risks are documented.
- App is ready for pilot users.
