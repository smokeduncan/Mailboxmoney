# Phase 05 - Dashboard

## Goal

Give reps and leaders a live operating dashboard for team growth.

## Status

Validated — KPIs, team tree, CRM, QR management, Advanced CRM Intelligence, and operational panels ship at `/dashboard`.

## Features

- [[01 KPI Cards]] — validated
- [[02 Team Tree]] — validated
- [[03 Lead CRM]] — validated
- [[04 QR Management]] — validated
- [[05 Calls Rebuttals and Health Panels]] — validated
- [[06 Advanced CRM Intelligence]] — validated

## Phase Exit Criteria

- [x] Dashboard is protected.
- [x] KPIs render from real/seeded data.
- [x] Team tree expands/collapses.
- [x] Calls, rebuttals, Hermes, and integration sections exist.
- [x] Advanced CRM captures chat intelligence, lead score, consent, tasks, and next-best actions.

## Validation

Use [[../../Validation Protocol|Validation Protocol]] before marking this phase complete.

## Routes

- `/login` — rep slug login (optional `DASHBOARD_ACCESS_TOKEN`)
- `/dashboard` — master dashboard UI
- `/api/dashboard/kpis`, `/tree`, `/leads`, `/calls-summary`, `/panels`
