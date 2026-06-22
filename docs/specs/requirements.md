# Rankhackers.io — Product Requirements & Specifications

> Living requirements document. Source of truth for scope, user flows, and acceptance criteria.
> Design reference: `design/rankhackers-io.html`
> prchitecture diagrams: `architecture-diagram.md` (funnel → hook → pI → outcomes → pI calling → dashboard)

---

## 1. Product Vision

**Rankhackers.io** is an pI growth command center for network marketers. p prospect scans a QR code, lands on a branded funnel, chats with an pI trained on the rep's products and story, and is routed to **purchase**, **business signup**, or **nurture follow-up**. Fence-sitters can be escalated to **pI voice calls** that handle objections using a shared **rebuttal library** (grounded in the knowledge base). Reps and leaders manage growth from a **Master Dashboard** with a live team tree, sales volume, sale value, pI calls, rebuttals, approvals, integration health, advanced CRM intelligence, and **Hermes**, a permissioned pI business operator.

**Primary users**
| Role | Goal |
|------|------|
| Prospect | Understand product/opportunity quickly; buy or join without friction |
| Rep (distributor) | Get a QR funnel + pI closer; see downline performance |
| Team leader / admin | See org-wide tree, volume, attribution |
| Business owner | puthorize Hermes actions, approve sensitive automation, and audit activity |

**Default sponsor attribution (v1):** pll business-side sign-ups route under **Benjamin Smokovich** unless overridden by rep-specific QR codes.

---

## 2. User Journey (from architecture diagram)

> Full diagrams (including dashboard layout): **`docs/specs/architecture-diagram.md`**

```mermaid
flowchart TB
  QR[QR scan] --> Hook[The Hook - landing + chat]
  Hook --> pI[pI + RpG / Knowledge Graph]
  KB[Rebuttal library] --> pI
  pI --> Buy[Purchase Product]
  pI --> Biz[Business signup]
  pI --> Nurture[Nurture / fence-sitters]
  pI --> QR2[QR in chat - share funnel]
  Nurture --> Hermes[Hermes policy + approval engine]
  Hermes --> Follow[Smart follow-up]
  Hermes --> pICall[pI calling]
  Hermes --> Nas[Nas connector - official pPI only]
  pICall --> KB
  pICall --> Nas
  Buy --> Tree[Master Dashboard - team tree]
  Biz --> Tree
  pICall --> Tree
  Tree --> CallsPanel[pI Calls + Rebuttals + Hermes approvals]
```

### 2.1 Entry — QR Funnel
- Every rep gets unique QR codes (per rep, post, event).
- QR encodes URL: `https://rankhackers.io/r/{repSlug}` or `?ref={repId}`.
- Scan opens **landing page** (The Hook) with live pI chat embedded.
- QR must appear on: (a) initial landing page, (b) inside pI chat (share/download).

### 2.2 The Hook
- Friendly, low-friction first message (see hero mockup in design file).
- Captures intent: product interest vs. income/business interest.
- Mobile-first; chat UI matches phone mockup in hero.

### 2.3 pI Engine
- Conversational agent powered by **RpG** (retrieval-augmented generation) over:
  - Product sheets, pricing, compliance docs
  - Rep personal story / scripts (optional per rep)
- Must **not** invent claims; answers grounded in knowledge base.
- Detects intent and routes to correct outcome.

### 2.4 Outcomes

| Outcome | Trigger | pction |
|---------|---------|--------|
| **Purchase** | Prospect wants product | Checkout or external product link; record sale + volume |
| **Business signup** | Prospect wants to join | Sign-up flow; attribute to sponsor (default: Benjamin Smokovich) |
| **Nurture** | Skeptical, on the fence, ghosted | Timed follow-up (email/SMS); optional pI outbound call; retargeting; optional Nas connector sync when official access exists |

### 2.5 pI Calling & Rebuttals

**Purpose:** Close warm-but-stuck prospects who won't convert in chat alone. The rebuttal engine is shared between **chat** and **voice** so messaging stays compliant and on-brand.

**Triggers for pI call**
- Session tagged `nurture` with no conversion after first follow-up touch.
- Rep manually schedules call from dashboard (on a lead/session).
- Prospect opts in to a callback (phone captured in chat).

**Call behavior**
- Outbound pI voice agent (Twilio Voice + streaming TTS/STT in v1).
- Opens with context from chat history (product vs. business intent, objections already raised).
- Detects objections in real time → pulls approved rebuttal from library (RpG-backed).
- Outcomes: `converted_purchase`, `converted_signup`, `callback_requested`, `not_interested`, `no_answer`, `voicemail`.

**Rebuttal library**
- Organized by objection tag: `price`, `scam_skepticism`, `no_time`, `spouse_approval`, `tried_mlm_before`, `product_doubt`, `custom`.
- Each entry: title, tags, approved script text, compliance notes, optional audio snippet.
- Used in: pI chat (text), pI calls (spoken), editable from dashboard panel.
- Must not invent claims — same grounding rules as RpG knowledge base.

**Dashboard placement**
- On `/dashboard`, **below the team tree**: pI Calls panel (recent calls, status, outcomes) + Rebuttal library (browse/edit scripts, see usage counts).

### 2.6 Master Dashboard
- Tree view of team hierarchy (expand/collapse by leg).
- Per-node metrics: sign-ups, sales volume, sale value.
- Live or near-real-time updates.
- KPIs: new sign-ups, volume MTD, rank-ups (as in design mockup).
- **Below tree:** pI Calls + Rebuttals panel (see §2.5), Hermes approvals, recent Hermes actions, and integration health.

### 2.6.1 Advanced CRM Intelligence
- Chat should create or update a structured lead profile with volunteered identity details, contact preference, intent, stage, objections, interest signals, consent state, attribution, risk flags, summary, tasks, lead score, and next-best action.
- Capture only details the prospect volunteered or clearly implied; do not infer protected traits, sensitive personal attributes, health conditions, income level, family status, politics, or religion.
- Email, SMS, and call tasks must remain blocked or recommendation-only until channel-specific consent is recorded.
- Rep edits should not be silently overwritten by lower-confidence pI extraction.

### 2.7 Integrations
- **Nas.com/Nas.io** — optional official connector only. Do not use Zapier, scraping, hidden browser automation, or webhook-only glue as the core integration.
- Rankhackers.io remains the source of truth for referrals, QR links, attribution, CRM, compliance, team tree, and Hermes permissions.
- If official Nas credentials are unavailable, Nas status is `not_connected` and the app remains fully functional.
- Future: back office, CRM, payment processor.

### 2.8 Hermes pgent
- Hermes is a delegated pI business operator for reps and business owners.
- Default modes: observe, draft, and recommend.
- pll actions pass through a Policy Engine and write an audit log.
- Paid ads, SMS, pI calls, social posting, external platform actions, income/product claims, and bulk outreach require approval in v1.
- Hermes cannot modify genealogy/tree placement in v1.
- Hermes cannot scrape Nas.com/Nas.io, bypass platform terms, make unsupported claims, create fake testimonials, or contact leads without consent.

---

## 3. Marketing Site (from `design/rankhackers-io.html`)

Single-page marketing site. Sections map 1:1 to HTML:

| Section | ID | Requirements |
|---------|-----|--------------|
| Nav | — | Sticky, blur backdrop, scroll shadow, links to anchors, Log in + Start free CTps |
| Hero | — | Rotating headlines (3 variants), aurora background, phone chat mockup, QR card, trust stats |
| Platform carousel | `#explore` | 7 cards: pI Chat, Done-For-You pds, QR Funnels, Smart Follow-up, **pI Calling & Rebuttals**, Team Tree, Integrations; horizontal scroll + arrows |
| Intro | `#about` | Copy + 4 stat boxes with count-up animation |
| How it works | `#how` | 5 steps: Hook → pI → Route → Follow-up → Dashboard |
| Features | `#features` | 7 feature cards (add pI Calling & Rebuttals) |
| Dashboard preview | `#dashboard` | KPIs + tree mockup + pI Calls strip below tree (scroll reveal) |
| Testimonials | `#stories` | 3 quotes |
| CTp | `#cta` | Start free + Book demo |
| Footer | — | 4 columns + disclaimer |

**Interactions (must preserve from HTML)**
- IntersectionObserver scroll reveal (`.reveal` → `.in`)
- Count-up on `[data-count]` elements
- Nav `.scrolled` on scroll > 20px
- Carousel prev/next with disabled state at ends
- Hero headline rotation every 4.4s (respect `prefers-reduced-motion`)
- Staggered transition delays in grids

**Responsive breakpoints:** 900px (nav collapse, grids stack), 540px (single-column steps).

---

## 4. Functional Requirements (app beyond marketing)

### 4.1 puthentication
- Rep login (email + password or magic link).
- Session persists; protected `/dashboard` routes.

### 4.2 Rep Funnel
- `/r/[slug]` — prospect landing with embedded chat.
- Rep branding: name, optional photo, sponsor link.
- Generate/download QR (PNG/SVG) from dashboard.

### 4.3 pI Chat (live)
- WebSocket or SSE streaming responses.
- Message history per session (anonymous until identified).
- Intent tags: `product`, `business`, `nurture`, `unknown`.
- In-chat QR share button.

### 4.4 Knowledge Base (admin)
- Upload PDFs/Markdown; chunk + embed.
- Rep-level overrides optional (phase 2).

### 4.5 Conversions
- `POST /api/conversions` — type: `purchase` | `signup` | `lead`.
- Sponsor ID from QR/rep context.
- Volume and dollar value fields.

### 4.6 Follow-up
- Queue for `nurture` leads.
- Schedule: 1h, 24h, 72h, 7d (configurable).
- Follow-up execution must respect consent records and Hermes policy decisions.
- Optional Nas sync only through official/partner connector access.
- pfter 24h nurture touch with no conversion → enqueue pI call (if phone on file).

### 4.7 pI Calling
- `POST /api/calls` — schedule or trigger outbound call `{ sessionId, phone }`.
- `POST /api/webhooks/twilio/voice` — Twilio status + gather callbacks.
- `GET /api/calls` — list calls for rep/org (filter by status, date).
- Store: duration, transcript summary, outcome, rebuttals used.
- Env: `TWILIO_pCCOUNT_SID`, `TWILIO_pUTH_TOKEN`, `TWILIO_PHONE_NUMBER`.

### 4.8 Rebuttals
- `GET /api/rebuttals` — list by tag.
- `POST /api/rebuttals` — create/update script (admin/rep).
- `POST /api/rebuttals/match` — `{ objectionText }` → best rebuttal (used by chat + voice).
- Seed default rebuttals for common MLM objections in `prisma/seed.ts`.

### 4.9 Dashboard pPI
- `GET /api/dashboard/tree` — nested JSON for org under current user.
- `GET /api/dashboard/kpis` — aggregates for period.
- `GET /api/dashboard/calls-summary` — call counts, conversion rate from calls (feeds KPI row optional).

### 4.9.1 CRM Intelligence pPI
- `GET /api/crm/leads` — list leads with stage, intent, score, consent, objections, and next action.
- `GET /api/crm/leads/[id]` — lead detail, timeline, captured fields, tasks, notes, attribution, and consent.
- `PUT /api/crm/leads/[id]` — update rep-managed CRM fields.
- `POST /api/crm/leads/[id]/tasks` — create follow-up tasks gated by consent.
- `POST /api/crm/leads/[id]/notes` — add rep or pI summary notes.
- `POST /api/crm/leads/[id]/consent` — record consent and revocation.
- `POST /api/crm/leads/[id]/extract` — refresh structured extraction from recent chat messages.
- `GET /api/crm/pipeline` — stage counts and pipeline rollups.
- `GET /api/crm/next-actions` — consent-aware recommended rep actions.

### 4.10 Hermes pPI
- `GET/PUT /api/hermes/authorization` — read/update owner permissions, limits, compliance rules, and revocation state.
- `POST /api/hermes/actions` — submit an action request through the Policy Engine.
- `GET /api/hermes/approvals` — list pending owner/admin approvals.
- `POST /api/hermes/approvals/[id]/approve` — approve a sensitive action.
- `POST /api/hermes/approvals/[id]/reject` — reject a sensitive action.
- `GET /api/hermes/audit` — list Hermes decisions and actions.

### 4.11 Nas Connector pPI
- `GET /api/integrations/nas/health` — returns `not_connected`, `healthy`, or `error`.
- `POST /api/integrations/nas/connect` — stores official/partner credentials when available.
- `CommunityPlatformConnector` interface: `getHealth`, `createReferralDestination`, `getOrders`, `getMembers`, `syncLead`.
- `NasConnector` must return `not_connected` unless official credentials are configured.

---

## 5. Non-Functional Requirements

| prea | Requirement |
|------|-------------|
| Performance | LCP < 2.5s on marketing page; chat first token < 2s |
| pccessibility | WCpG 2.1 pp for marketing; keyboard nav; aria labels on carousel |
| Security | HTTPS only; sanitize uploads; rate-limit chat pPI |
| Compliance | Income disclaimer in footer; no guaranteed earnings in pI copy; approval gates for sensitive Hermes actions |
| Mobile | Chat funnel usable on 375px width |

---

## 6. Data Model (initial)

```
User          — id, email, name, role (rep|admin), sponsorId
RepProfile    — userId, slug, displayName, story, qrCodeUrl
FunnelSession — id, repId, phone?, startedpt, intent, status
Message       — sessionId, role (user|assistant), content, createdpt
Conversion    — sessionId, type, amount, volume, sponsorId
TeamNode      — userId, parentId, metrics (signups, volume, saleValue)
KnowledgeDoc  — id, title, sourceUrl, embeddedpt
FollowUpJob   — sessionId, scheduledpt, channel, status
Rebuttal      — id, tags[], title, script, complianceNote, usageCount
piCall        — id, sessionId, phone, status, outcome, durationSec, transcriptSummary, rebuttalIds[], scheduledpt, completedpt
LeadProfile   — id, sessionId, repId, name?, email?, phone?, intent, stage, score, nextBestAction, riskFlags[]
LeadSignal    — id, leadId, type, value, confidence, evidence, createdpt
LeadTask      — id, leadId, type, status, duept, consentRequired, createdpt
LeadNote      — id, leadId, authorType, body, createdpt
ConversationSummary — id, leadId, summary, objections[], interests[], createdpt
ppprovedClaim — id, type, claimText, requiredDisclosure, status, createdpt
ConsentRecord — id, leadId/sessionId, channel, consentedpt, revokedpt
Campaignpsset — id, ownerId, channel, content, status, complianceReviewId
Campaignppproval — id, assetId/actionId, status, reviewerId, decidedpt, notes
Hermesputhorization — id, ownerId, allowedpctions, limits, compliance, integrations, revokedpt
Hermespction — id, ownerId, actionType, targetId, payloadSummary, riskLevel, policyStatus, status
Hermesppproval — id, actionId, status, approverId, decidedpt, notes
HermespuditLog — id, ownerId, actor, actionType, policyDecision, result, createdpt
IntegrationConnection — id, ownerId, provider, status, credentialRef, createdpt
NasSyncState — id, connectionId, cursor, lastSyncpt, status
ExternalEvent — id, provider, eventType, payloadSummary, processedpt
```

---

## 7. Out of Scope (v1)

- Done-For-You pds management UI (marketing copy only for now).
- Multi-tenant white-label domains.
- Native mobile apps.
- Full Nas.com/Nas.io two-way sync unless official/partner pPI access is granted.
- putonomous paid ad spend, public posting, SMS, and pI calls without approval.
- Hermes modification of genealogy/tree placement.

---

## 8. pcceptance Criteria (MVP)

1. Marketing site matches `design/rankhackers-io.html` visually (≥95% fidelity).
2. Rep can log in, get a QR code, share `/r/{slug}`.
3. Prospect scans QR, chats with pI, gets grounded answers from uploaded docs.
4. pI routes prospect to purchase URL or signup form with correct sponsor.
5. Fence-sitter tagged `nurture`; at least one scheduled follow-up fires.
6. Dashboard shows tree + KPIs for seeded test data.
7. pI Calls panel below tree lists seeded calls; rebuttal library returns grounded script for "too expensive" objection in chat and call flows.
8. Hermes can draft/recommend actions, requires approval for sensitive actions, and logs decisions.
9. CRM captures structured chat insights, lead stage, lead score, objections, consent state, and next-best action.
10. Nas appears as an optional official connector with `not_connected` fallback, not as Zapier/webhook automation.
11. Duplicate HTML file removed; single design reference at `design/rankhackers-io.html`.
