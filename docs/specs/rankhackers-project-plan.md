# Rankhackers.io Full App Planning Document

## Summary

**Rankhackers.io** is an AI growth command center for network marketers. The app gives reps QR-powered funnels, compliant AI chat, lead follow-up, product/business conversion routing, team-tree analytics, and a permissioned autonomous AI operator named **Hermes**.

Rankhackers.io owns the source of truth for referrals, QR links, sponsor attribution, CRM, compliance, team tree, and Hermes permissions. External platforms such as Nas.com/Nas.io are optional connected channels and must only be integrated through official or partner-approved access.

## Product Vision

- Help network marketers sell products, recruit reps, and manage downline growth from one dashboard.
- Route prospects from a rep-specific QR code or referral link into an AI-powered funnel.
- Use AI to qualify intent, answer grounded questions, route to product purchase or business signup, and nurture fence-sitters.
- Give reps and leaders visibility into signups, product sales, team volume, sale value, follow-ups, AI calls, and tree growth.
- Let Hermes act as a delegated AI business operator only within owner-approved permissions and compliance rules.

## Core User Flows

- **Prospect flow:** QR scan -> branded funnel -> AI chat -> buy product, join business, book call, or enter nurture.
- **Rep flow:** login -> get QR/referral link -> view leads -> approve Hermes actions -> monitor tree and volume.
- **Leader/admin flow:** manage knowledge base, rebuttals, users, attribution, and compliance review.
- **Hermes flow:** observe activity -> draft/recommend actions -> request approval when needed -> execute approved actions -> log everything.
- **Nas integration flow:** connect only through official/partner API access; otherwise show `not_connected` and keep Rankhackers fully functional.

## Core Product Scope

- Marketing site based on `design/rankhackers-io.html`.
- Rep funnel at `/r/[slug]` with AI chat and QR sharing.
- QR generator for rep, campaign, post, event, and chat sharing.
- AI chat powered by RAG over approved product, opportunity, story, FAQ, disclaimer, and rebuttal docs.
- Conversion routing for `purchase`, `signup`, `lead`, `book_call`, and `nurture`.
- Master dashboard with KPIs, tree view, lead CRM, AI calls, rebuttals, approvals, Hermes activity, and integration health.
- Advanced CRM Intelligence that converts prospect chats into structured lead profiles, intent, stages, objections, interest signals, consent state, tasks, lead scores, summaries, risk flags, and next-best-action recommendations.
- Follow-up engine for opted-in email, SMS, and voice call outreach.
- AI calling with Twilio or equivalent voice provider, using the same approved rebuttal library as chat.
- Campaign Studio for compliant posts, ad copy, email/SMS scripts, and owner-approved campaign assets.
- Integration Hub for Nas.com/Nas.io, future community tools, payment systems, CRMs, ad platforms, and messaging tools.

## Hermes Agent

Hermes is a permissioned AI operator, not an unrestricted automation bot. Every Hermes action must pass through a Policy Engine and produce an immutable audit log.

### Autonomy Levels

- `observe`: read dashboards, leads, tree activity, conversion history, and integration health.
- `draft`: prepare copy, follow-ups, campaign assets, scripts, and funnel content.
- `recommend`: suggest next-best actions for leads, reps, campaigns, and team growth.
- `execute_with_limits`: perform owner-authorized low-risk actions within configured limits.
- `approval_required`: prepare sensitive actions and wait for owner/admin approval.
- `forbidden`: refuse actions that violate platform, legal, compliance, or product rules.

### Default Allowed Actions

- Analyze leads and funnel sessions.
- Draft messages, posts, ads, scripts, and follow-ups.
- Create QR/funnel assets.
- Suggest follow-up tasks.
- Summarize team tree activity.
- Update CRM stages when the owner has enabled that permission.

### Approval-Required Actions

- Paid ads.
- SMS marketing.
- AI voice calls.
- Public social posting.
- External platform actions.
- Income/product claims.
- Bulk outreach.

### Forbidden V1 Actions

- Modifying genealogy/tree placement.
- Scraping Nas.com/Nas.io.
- Bypassing third-party terms.
- Making unsupported income, lifestyle, product, health, or medical claims.
- Creating fake testimonials.
- Sending spam or contacting people without consent.

## Hermes Interfaces

- `HermesAuthorizationManifest`
  - owner ID
  - allowed actions
  - limits
  - compliance settings
  - integration permissions
  - revocation state
- `HermesActionRequest`
  - action type
  - owner ID
  - target ID
  - payload summary
  - risk level
  - reason
- `PolicyDecision`
  - `allowed`
  - `approval_required`
  - `blocked`
  - reason
  - optional required approval type
- `HermesApproval`
  - owner/admin approval
  - rejection
  - edits
  - timestamps
  - notes
- `HermesAuditLog`
  - actor
  - action
  - policy decision
  - payload summary
  - result
  - timestamp

Agent rules live in `docs/agents/hermes.skill.md` and `.cursor/rules/hermes.mdc`.

## Nas.com/Nas.io Integration

Do not use Zapier or webhook-based glue as the core Nas.com/Nas.io integration.

- Rankhackers.io owns referrals, QR links, attribution, CRM, compliance, tree structure, and Hermes permissions.
- Nas is an optional connected channel for community/product/member workflows if official or partner API access exists.
- The connector returns `not_connected` unless official credentials are configured.
- The app must not scrape, reverse engineer, use hidden browser automation, depend on Zapier, or call unofficial endpoints.
- The app remains fully functional when Nas is not connected.

### Connector Interface

- `CommunityPlatformConnector`
  - `getHealth()`
  - `createReferralDestination(repId)`
  - `getOrders(since)`
  - `getMembers(since)`
  - `syncLead(lead)`
- `NasConnector`
  - uses official credentials only
  - returns `not_connected` by default
  - refuses Zapier/webhook/unofficial configuration

Agent rules live in `docs/agents/nas-connector.skill.md` and `.cursor/rules/nas-connector.mdc`.

## Data Model

Keep planned core models:

- `User`
- `RepProfile`
- `FunnelSession`
- `Message`
- `Conversion`
- `KnowledgeDoc`
- `FollowUpJob`
- `Rebuttal`
- `AiCall`

Add tree/metrics support through recursive `User.sponsorId` or a dedicated `TeamNode` strategy.

Add CRM intelligence models:

- `LeadProfile`
- `LeadSignal`
- `LeadStageHistory`
- `LeadTask`
- `LeadNote`
- `LeadScore`
- `ConversationSummary`
- `ConversationExtraction`
- `AttributionTouch`

Add compliance models:


- `ComplianceReview`
- `ConsentRecord`
- `CampaignAsset`
- `CampaignApproval`

Add Hermes models:

- `HermesAuthorization`
- `HermesAction`
- `HermesApproval`
- `HermesAuditLog`

Add integration models:

- `IntegrationConnection`
- `NasSyncState`
- `ExternalEvent`

Use Postgres + Prisma for v1. Use pgvector for RAG embeddings.

## API Surface

- `POST /api/chat`
- `POST /api/conversions`
- `GET /api/qr/[slug]`
- `GET /api/dashboard/tree`
- `GET /api/dashboard/kpis`
- `GET /api/dashboard/calls-summary`
- `GET /api/crm/leads`
- `GET /api/crm/leads/[id]`
- `PUT /api/crm/leads/[id]`
- `POST /api/crm/leads/[id]/tasks`
- `POST /api/crm/leads/[id]/notes`
- `POST /api/crm/leads/[id]/consent`
- `POST /api/crm/leads/[id]/extract`
- `GET /api/crm/pipeline`
- `GET /api/crm/next-actions`
- `GET/POST /api/rebuttals`
- `POST /api/rebuttals/match`
- `GET/POST /api/calls`
- `POST /api/webhooks/twilio/voice`
- `GET/PUT /api/hermes/authorization`
- `POST /api/hermes/actions`
- `GET /api/hermes/approvals`
- `POST /api/hermes/approvals/[id]/approve`
- `POST /api/hermes/approvals/[id]/reject`
- `GET /api/hermes/audit`
- `GET /api/integrations/nas/health`
- `POST /api/integrations/nas/connect`

## Implementation Phases

1. **Brand + foundation:** ensure all product references use Rankhackers.io, scaffold Next.js, TypeScript, Prisma, Postgres, auth, env templates, and design tokens.
2. **Marketing site:** port the existing design into reusable React components with mobile nav, carousel, animations, and dashboard preview.
3. **QR funnel MVP:** add rep profiles, QR generation, `/r/[slug]`, chat UI, lead capture, conversion routing, and default sponsor fallback.
4. **RAG + compliance:** add knowledge uploads, embeddings, disclaimers, refusal rules, and rebuttal matching.
5. **Dashboard:** build KPIs, tree view, lead CRM, QR management, calls panel, rebuttal library, and admin controls.
6. **Advanced CRM Intelligence:** extract structured lead profiles from chat, score leads, track stages, create consent-aware tasks, preserve attribution, and recommend next-best actions.
7. **Hermes core:** add authorization manifests, policy engine, action registry, approval queue, audit log, owner controls, and agent rule files.
8. **Follow-up + AI voice:** add consent ledger, nurture schedules, email/SMS gating, Twilio calls, transcripts, call outcomes, and rebuttals used.
9. **Nas connector:** add connector interface, official credential handling, health state, contract tests, and dashboard integration status.
10. **Campaign Studio:** add compliant content generation, ad drafts, campaign approvals, and later Meta/TikTok/Google API readiness.
11. **Production readiness:** add rate limits, monitoring, audit retention, security review, compliance review, README, and acceptance testing.

## Cursor/Codex Workflow

- Use Cursor and Codex against the same workspace, with one tool editing at a time to avoid stale buffers.
- Add shared rules so future agents preserve Rankhackers naming, Hermes authorization, compliance requirements, and Nas connector constraints.
- Model the app UX after Cursor's agent direction: background work, approval queues, tool connectors, durable context, and multiple specialized agents.
- Keep agent rules in repo so every future implementation pass inherits the same operating constraints.

## Compliance Requirements

- Block unsupported income, lifestyle, rank, medical, health, guarantee, and easy-money claims.
- Require approved disclosures for business opportunity, endorsements, testimonials, and ad copy.
- Require consent records before email, SMS, or voice outreach.
- Store AI-generated content, owner edits, approvals, rejected claims, ad drafts, call logs, and outbound messages.
- Treat compliance as a first-class product layer before paid ads, SMS, and AI calling.
- CRM extraction may only store volunteered or clearly implied information, must not infer protected or sensitive traits, and must preserve confidence/evidence for high-value captured fields.

## Testing Plan

- Unit test QR/referral generation, sponsor fallback, intent classification, RAG grounding, claim blocking, and rebuttal matching.
- Unit test CRM extraction for volunteered identity, intent, stage, objections, interest signals, lead score, consent gating, do-not-contact handling, and rep-edit preservation.
- Unit test Hermes policy outcomes for allowed, approval-required, blocked, revoked, and limit-exceeded states.
- Unit test Hermes cannot launch ads, send SMS, make claims, call leads, or modify tree placement without approval.
- Unit test Nas connector returns `not_connected` without official credentials and rejects Zapier/webhook/unofficial config.
- Integration test prospect chat creates session, intent, conversion/nurture status, follow-up job, and audit log.
- Integration test owner approval unlocks a pending Hermes action and records the decision.
- E2E test QR funnel -> chat -> purchase/signup/nurture -> dashboard update.
- E2E test chat -> CRM extraction -> lead profile -> pipeline/task/consent update.
- E2E test dashboard shows tree, KPIs, calls, rebuttals, Hermes status, approvals, audit events, and Nas health.

## MVP Acceptance Criteria

- All app/docs/design references use **Rankhackers.io**.
- Rep can log in, get a QR code, copy/download it, and share `/r/[slug]`.
- Prospect can enter through QR/funnel and chat with grounded AI.
- AI routes prospect to product purchase, business signup, booking, or nurture.
- CRM captures structured chat insights, lead stage, lead score, objections, consent state, and next-best action.
- Signup attribution uses rep context or defaults to Benjamin Smokovich.
- Dashboard shows seeded and live tree data with signups, volume, and sale value.
- Rebuttal engine returns approved scripts for common objections.
- Hermes can draft and recommend actions while logging every decision.
- Hermes cannot execute sensitive actions without approval.
- Nas appears only as an optional official connector, not Zapier/webhook automation.
- Compliance blocks unsupported claims and records review history.

## Assumptions

- Final public brand is exactly **Rankhackers.io**.
- Workspace folder `MailboxMoney` remains unchanged.
- Benjamin Smokovich remains the v1 default sponsor.
- Hermes is enabled by default only for observe, draft, and recommend modes.
- Paid ads, SMS, AI calls, and public posting require approval in v1.
- Genealogy/tree placement cannot be modified by Hermes in v1.
- Nas.com/Nas.io integration is not a launch blocker.
