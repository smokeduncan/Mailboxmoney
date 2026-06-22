# Decision Log

| Date | Decision | Rationale |
| --- | --- | --- |
| 2026-06-06 | Product name is Rankhackers.io. | User selected this exact public brand. |
| 2026-06-06 | Workspace folder remains `MailboxMoney`. | Rename was for product/docs/site, not local root folder. |
| 2026-06-06 | Benjamin Smokovich is default sponsor in v1. | Existing requirements specify fallback attribution. |
| 2026-06-06 | Hermes defaults to observe/draft/recommend only. | Reduces risk while preserving useful autonomy. |
| 2026-06-06 | Paid ads, SMS, AI calls, social posting, external platform actions, claims, and bulk outreach require approval in v1. | Protects against compliance, platform, and consent risk. |
| 2026-06-06 | Hermes cannot modify genealogy/tree placement in v1. | Prevents high-impact attribution errors. |
| 2026-06-06 | Nas.com/Nas.io is official-connector-only. | Avoids brittle Zapier/webhook-only glue, scraping, and terms risk. |
| 2026-06-06 | Nas integration is not a launch blocker. | Core product must work without external platform dependency. |
| 2026-06-06 | Obsidian folder is the project command center. | Makes status, plans, decisions, and risks easy to answer later. |
| 2026-06-06 | Use Next.js 16.2.7 for the scaffold. | `create-next-app@latest` installed Next.js 16.2.7; validation passed with lint, build, and dev server checks. |
| 2026-06-07 | Pin Prisma to 6.19.3 for now. | Prisma 7 changes datasource URL handling and the current v6 schema validates/generates successfully; v6 warns that `package.json#prisma` seed config should later move to `prisma.config.ts`. |
| 2026-06-07 | Use project-local Postgres on port `5434` for development. | Avoids conflict with system Postgres on `5432`; `.env` points to `rankhackers/rankhackers@localhost:5434/rankhackers`. |
| 2026-06-10 | Advanced CRM Intelligence is validated before Hermes Core. | CRM now provides consent-aware lead context, scoring, tasks, summaries, and next-best actions; validation fixed stale dashboard filter responses so Hermes can build on reliable CRM state. |
| 2026-06-10 | Hermes Codex provider default is `gpt-5.5`, not `gpt-5.3-codex`. | The local Hermes gateway rejected `gpt-5.3-codex` for ChatGPT-backed Codex auth; `gpt-5.5` was verified with a Hermes one-shot and dashboard chat validation passed. |
| 2026-06-16 | Dashboard login uses a server-action form instead of client-only submit handling. | Troubleshooting found the hydrated submit handler could fail to attach in browser automation; server actions preserve secure cookie login and work with or without client hydration. |
| 2026-06-16 | Do not run `npm audit fix --force` for the remaining PostCSS advisory. | The high-severity `esbuild` issue was fixed safely, but the remaining moderate advisory is through Next.js 16.2.7 and npm proposes downgrading Next to 9.3.3, which would break the app. |
