# Product Requirements

## User Roles

  Role   Goal  
  ---   ---  
  Prospect   Understand product or opportunity and choose buy, join, book, or nurture.  
  Rep   Share QR funnel, capture leads, follow up, monitor sales and team growth.  
  Leader/Admin   Manage knowledge base, users, rebuttals, attribution, and compliance.  
  Business Owner   Authorize Hermes, approve sensitive actions, review audit logs.  

## Core Flows

- **Prospect:** QR scan -> branded funnel -> AI chat -> purchase, signup, booking, or nurture.
- **Rep:** login -> QR/referral tools -> lead CRM -> pipeline/tasks -> dashboard -> approve Hermes actions.
- **Admin:** upload docs -> manage rebuttals -> monitor compliance -> inspect tree.
- **Hermes:** observe -> draft/recommend -> policy check -> approval if sensitive -> execute/log.
- **Nas:** official connector health check -> connect if credentials exist -> otherwise `not_connected`.

## Functional Requirements

- Rep authentication and protected dashboard.
- Rep profile with slug, display name, story, and sponsor relationship.
- QR codes for rep, campaign, event, post, and chat sharing.
- `/r/[slug]` funnel with live AI chat.
- RAG over approved docs, FAQs, disclaimers, product sheets, stories, and rebuttals.
- Conversion API for `purchase`, `signup`, `lead`, `book_call`, and `nurture`.
- Advanced CRM Intelligence that extracts volunteered lead details, intent, stage, objections, interest signals, consent state, attribution, risk flags, summaries, tasks, lead score, and next-best action from chat.
- Lead profile and pipeline views with filters for stage, intent, score, objection, consent, and recommended action.
- Follow-up engine with consent checks and Hermes policy checks.
- AI calling with opt-in, approval, call outcome logging, and rebuttals used.
- Master dashboard with KPIs, tree, CRM, calls, rebuttals, approvals, audit, and integration health.
- Hermes authorization manifest, policy engine, approval queue, and audit log.
- Nas connector with official credentials only and `not_connected` fallback.

## Non-Functional Requirements

- Marketing LCP target: under 2.5s.
- Chat first-token target: under 2s after request starts.
- Mobile funnel usable at 375px width.
- WCAG 2.1 AA direction for marketing and dashboard basics.
- HTTPS-only production posture.
- Sanitized uploads and rate-limited chat/actions.
- Audit logs for Hermes, compliance reviews, outbound messages, and approvals.
- CRM extraction must avoid protected-trait or sensitive personal inference and must preserve evidence/confidence for captured fields.

## Source Of Truth

- Full planning doc: [[Full App Planning Document]]
- Acceptance criteria: [[MVP Acceptance Criteria]]
- Architecture: [[System Architecture]]
