# 02 Nurture Scheduler

## Objective

Schedule follow-up jobs for fence-sitters.

## Build Plan

- [x] Add `FollowUpJob`.
- [x] Add `scheduleNurtureSequence`.
- [x] Create jobs at 1h, 24h, 72h, and 7d.
- [x] Add cron route to process pending jobs.
- [x] Gate execution through consent and Hermes policy.
- [x] Add CRM API route to schedule/view lead nurture jobs.
- [x] Auto-schedule nurture sequence when CRM sync moves a lead to nurture.
- [x] Add atomic job processing guard so concurrent cron workers cannot double-process the same job.

## Validation

- [x] Four jobs are created.
- [x] Jobs do not send before scheduled time.
- [x] Completed jobs are not repeated.
- [x] Jobs fail safely when consent/policy is missing.
- [x] Do-not-contact leads are blocked.
- [x] Cron route requires `CRON_SECRET`.
- [x] Concurrent processors do not create duplicate completed tasks.

## Implementation References

- `prisma/schema.prisma`
- `prisma/migrations/20260608160000_nurture_scheduler/migration.sql`
- `src/lib/crm/nurture.ts`
- `src/lib/crm/follow-up.ts`
- `src/lib/crm/sync.ts`
- `src/app/api/crm/leads/[id]/nurture/route.ts`
- `src/app/api/cron/follow-up-jobs/route.ts`
- `src/lib/cron-auth.ts`
- `tests/unit/crm-nurture.test.ts`
- `tests/integration/crm-nurture-scheduler.test.ts`

## Validator Notes

- Validated on 2026-06-12.
- Added an atomic pending-job transition so duplicate cron/process workers cannot mark the same job sent twice or create duplicate lead tasks.
- Added a concurrent processor regression test for the same due job.
- Full validation: targeted scheduler suite 26/26, full Vitest suite 222/222, Prisma validate/generate, migration status, lint, production build, and Playwright E2E all passed.

## Done Criteria

Complete and validated. Nurture leads receive scheduled jobs and pending jobs only process after consent, Hermes policy, and cron authorization checks pass.
