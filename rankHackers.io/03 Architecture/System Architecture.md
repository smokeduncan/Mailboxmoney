# System Architecture

> **Animated diagram:** [System Architecture animated.svg](./System Architecture animated.svg) — open in a browser to see flow animations (particles, pulsing nodes, dashed connectors).

## High Level Flow

```mermaid
flowchart TB
  QR["QR / referral link"]   > Funnel["/r/[slug] funnel"]
  Funnel   > Chat["AI chat"]
  Chat   > RAG["RAG + approved knowledge"]
  Chat   > Rebuttals["Rebuttal library"]
  Chat   > CRMIntel["CRM intelligence extraction"]
  Chat   > Routes["Routing decision"]
  CRMIntel   > LeadCRM["Lead profile + pipeline"]
  Routes   > Purchase["Product purchase"]
  Routes   > Signup["Business signup"]
  Routes   > Nurture["Nurture"]
  Nurture   > Hermes["Hermes policy engine"]
  Hermes   > Followup["Email / SMS follow up"]
  Hermes   > Voice["AI voice call"]
  Hermes   > Approval["Owner approval queue"]
  Hermes   > Audit["Audit log"]
  Hermes   > Nas["Nas official connector"]
  Purchase   > Dashboard["Master dashboard"]
  Signup   > Dashboard
  Followup   > Dashboard
  Voice   > Dashboard
  LeadCRM   > Dashboard
  Dashboard   > Tree["Team tree + KPIs"]
```

## Subsystems

  **Frontend:** marketing page, prospect funnel, chat UI, dashboard, approval queue, integration health.
  **Backend API:** chat, conversions, dashboard metrics, QR, calls, rebuttals, Hermes, integrations.
  **Database:** Postgres with Prisma; pgvector for embeddings.
  **AI layer:** RAG retrieval, chat completion, intent classification, rebuttal matching.
  **CRM intelligence layer:** structured lead extraction, lead scoring, pipeline stage history, consent-aware tasks, conversation summaries, attribution, risk flags, and next-best-action recommendations.
  **Hermes layer:** action registry, policy engine, approval queue, audit logging.
  **Compliance layer:** consent records, campaign approvals, review history, and disclaimers.
  **Integration layer:** official connectors only; Nas starts with `not_connected` fallback.

## First Build Shape

Use a single Next.js app with App Router and TypeScript. Keep integration logic behind interfaces from the beginning so Nas, CRM, payments, and ad platforms can be added without touching core funnel and tree logic.

Build Advanced CRM Intelligence before Hermes Core so Hermes has clean, consent-aware lead context instead of acting directly on raw chat transcripts.
