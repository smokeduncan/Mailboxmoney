# Source Map

## Obsidian Project Notes

- [[00 Project Hub]]
- [[Full App Planning Document]]
- [[Product Brief]]
- [[Product Requirements]]
- [[MVP Acceptance Criteria]]
- [[System Architecture]]
- [[Data Model and API Surface]]
- [[Implementation Plan]]
- [[Build Plan]]
- [[Sprint Roadmap]]
- [[Phase Index]]
- [[Validation Protocol]]
- [[Hermes Agent Plan]]
- [[Nas Connector Plan]]
- [[Cursor Codex Operating Rules]]
- [[Project Status]]
- [[Decision Log]]
- [[Risk Register]]
- [[Open Questions]]

## Workspace Source Files

  File   Purpose  
  ---   ---  
  `README.md`   Local setup, commands, and Obsidian links.  
  `package.json`   Scripts, dependencies (Next.js 16, Prisma 6).  
  `.env.example`   Environment template (port 5434, Nas, Twilio, OpenAI).  
  `vitest.config.ts`   Unit/component test config.  
  `playwright.config.ts`   E2E test config (auto-starts dev server).  
  `docker-compose.yml`   Optional Docker Postgres (port 5433).  
  `design/rankhackers-io.html`   Canonical visual design reference.  
  `docs/specs/rankhackers-project-plan.md`   Canonical full project plan outside Obsidian folder.  
  `docs/specs/requirements.md`   Product requirements and acceptance criteria.  
  `docs/specs/architecture-diagram.md`   Architecture diagrams and component map.  
  `docs/superpowers/plans/2026-06-06-rankhackers-full-app.md`   Detailed implementation checklist.  
  `docs/agents/hermes.skill.md`   Hermes agent behavior and safety rules.  
  `docs/agents/nas-connector.skill.md`   Nas connector behavior and safety rules.  
  `.cursor/rules/hermes.mdc`   Cursor rule for Hermes implementation.  
  `.cursor/rules/nas-connector.mdc`   Cursor rule for Nas connector implementation.  

## Application Code (Phase 1 foundation)

  Path   Purpose  
  ---   ---  
  `src/app/layout.tsx`   Root layout, Rankhackers.io metadata.  
  `src/app/page.tsx`   Scaffold home page.  
  `src/app/globals.css`   Global styles.  
  `src/lib/db.ts`   Prisma client singleton.  
  `src/lib/env.ts`   Typed environment access.  
  `prisma/schema.prisma`   Full data model (core, Hermes, compliance, integrations).  
  `prisma/seed.ts`   Benjamin Smokovich + sample downline + Nas stub.  
  `prisma/migrations/`   Applied migrations.  
  `scripts/postgres-local.ps1`   Project-local Postgres on port 5434.  
  `scripts/setup-database.ps1`   Full DB setup (migrate + seed).  
  `scripts/fix-migrate-permissions.ps1`   Reset + re-migrate helper.  
  `tests/unit/env.test.ts`   Environment template validation.  
  `tests/unit/home.test.tsx`   Home page smoke test (RTL).  
  `tests/e2e/smoke.spec.ts`   Home page E2E smoke test.  
  `tests/README.md`   Test command reference.  

## Application Code (Phase 2 marketing site)

  Path   Purpose  
  ---   ---  
  `src/styles/tokens.css`   Brand colors, typography, spacing, and motion tokens.  
  `src/styles/marketing.css`   Marketing page layout, responsive rules, and base visual system.  
  `src/styles/motion.css`   Motion orchestration, QR scan affordance, carousel focus states, and reduced-motion overrides.  
  `src/components/marketing/MarketingPage.tsx`   Marketing page composition.  
  `src/components/marketing/Nav.tsx`   Sticky desktop/mobile navigation.  
  `src/components/marketing/Hero.tsx`   Animated hero, rotating headline, phone mockup, and QR card.  
  `src/components/marketing/PlatformMenu.tsx`   Horizontal platform carousel.  
  `src/components/marketing/DashboardPreview.tsx`   Dashboard preview and KPI motion.  
  `src/hooks/useHeroEntrance.ts`   Hero entrance sequencing and float readiness classes.  
  `src/hooks/useCarouselScroll.ts`   Carousel scroll, drag, keyboard, and bounds state.  
  `src/hooks/useScrollReveal.ts`   IntersectionObserver-based section reveals with reduced-motion support.  

## Application Code (Phase 3 QR funnel MVP)

  Path   Purpose  
  ---   ---  
  `src/lib/rep.ts`   Rep slug normalization, lookup, default sponsor fallback, and direct downline queries.  
  `src/lib/qr.ts`   Funnel URL construction and branded PNG QR generation.  
  `src/lib/qr-brand.ts`   Custom branded SVG QR renderer exported to PNG with Sharp.  
  `src/app/api/qr/[slug]/route.ts`   QR API endpoint returning PNG for valid reps and JSON 404 for unknown reps.  
  `src/app/r/[slug]/page.tsx`   Rep-specific funnel route with metadata and invalid-slug handling.  
  `src/app/r/[slug]/not-found.tsx`   Friendly funnel not-found state with default funnel and home links.  
  `src/components/funnel/FunnelLanding.tsx`   Prospect funnel layout with rep intro, chat shell, QR share card, and sponsor link.  
  `src/components/funnel/QrShareCard.tsx`   QR image, copy-link action, download link, and share URL display.  
  `src/components/funnel/ChatShell.tsx`   Early chat shell preview component retained for funnel UI history.  
  `src/components/funnel/ChatWindow.tsx`   Client chat session bootstrap, message send flow, optimistic UI, and session storage.  
  `src/components/funnel/MessageBubble.tsx`   Assistant and prospect chat bubble rendering.  
  `src/app/api/chat/route.ts`   Chat API for start, resume, and message actions.  
  `src/app/api/conversions/route.ts`   Conversion API for purchase, signup, lead, book call, and nurture outcomes.  
  `src/lib/funnel-chat.ts`   Funnel chat persistence for `FunnelSession` and `Message` records.  
  `src/lib/chat-responder.ts`   Compliance-safe placeholder assistant responses.  
  `src/lib/intent.ts`   Basic product/business/nurture intent classifier.  
  `src/lib/conversion-routing.ts`   Conversion CTA, intent mapping, status mapping, and confirmation helpers.  
  `src/lib/conversions.ts`   Conversion persistence, session status updates, idempotent CTAs, and fallback attribution.  
  `src/lib/sponsor.ts`   Sponsor attribution helper with default sponsor fallback.  
  `src/components/funnel/ConversionActions.tsx`   Chat next-step CTA buttons and conversion feedback.  
  `src/styles/funnel.css`   Funnel route layout, responsive behavior, QR card, chat shell, and not-found styles.  
  `tests/helpers/decodeQrPng.ts`   Sharp + jsQR helper that verifies rendered QR PNGs decode to funnel URLs.  
  `tests/unit/chat-responder.test.ts`   Placeholder reply and compliance language tests.  
  `tests/unit/conversion-routing.test.ts`   Conversion type, intent, and session status routing tests.  
  `tests/integration/chat-route.test.ts`   Database-backed chat session and message persistence tests.  
  `tests/integration/conversions-route.test.ts`   Database-backed conversion attribution, fallback, and validation tests.  
  `tests/unit/rep.test.ts`   Slug normalization tests.  
  `tests/unit/qr.test.ts`   Funnel URL and PNG QR generation tests.  
  `tests/integration/rep.test.ts`   Database-backed rep lookup, fallback, sponsor, and downline tests.  
  `tests/integration/qr-route.test.ts`   Database-backed QR route response tests.  
  `tests/integration/load-env.ts`   Integration test environment loading.  
  `prisma/seed.ts`   Benjamin default sponsor and sample downline seed data.  

## Application Code (Phase 4 RAG + compliance)

  Path   Purpose  
  ---   ---  
  `src/lib/knowledge-doc.ts`   Knowledge document categories, validation, sanitization, CRUD, upload helpers, and chunk sync hooks.  
  `src/lib/knowledge-chunk.ts`   Knowledge chunking, pgvector writes, per-doc sync, and all-doc embedding sync.  
  `src/lib/embeddings.ts`   OpenAI embedding provider, test override, and pgvector formatting helpers.  
  `src/lib/rag.ts`   Retrieval limits, safe fallback, vector search, and formatted context output.  
  `src/lib/openai-chat.ts`   OpenAI chat provider, streaming parser, model config, and test provider override.  
  `src/lib/grounded-chat.ts`   Grounded system prompt, RAG-backed chat messages, streaming turn generation, and fallback behavior.  
  `src/lib/funnel-chat.ts`   Funnel session persistence, grounded replies, streaming prepare/finalize helpers, and intent routing.  
  `src/app/api/chat/route.ts`   Chat API with start/resume/message actions and SSE streaming for grounded replies.  
  `src/components/funnel/ChatWindow.tsx`   Client chat UI with optimistic user message, streamed assistant tokens, and completion handling.  
  `src/app/api/knowledge/route.ts`   Knowledge list/create API with JSON and multipart upload support plus indexing status.  
  `src/app/api/knowledge/[id]/route.ts`   Knowledge detail, update, delete API, and re-indexing status.  
  `src/app/internal/knowledge/page.tsx`   Internal knowledge upload/admin page.  
  `src/components/knowledge/KnowledgeAdminPanel.tsx`   Client UI for file/manual upload, filtering, editing, deleting, and indexing status.  
  `src/styles/knowledge.css`   Internal knowledge admin layout and responsive styles.  
  `scripts/knowledge-data.ts`   CLI helper for uploading fixture docs, syncing embeddings, and retrieval verification.  
  `scripts/set-openai-key.ps1`   Local secure setter for `OPENAI_API_KEY` in ignored env files.  
  `tests/unit/knowledge-doc.test.ts`   Knowledge category, file validation, sanitization, and title derivation tests.  
  `tests/unit/knowledge-chunk.test.ts`   Chunk size and paragraph-boundary behavior tests.  
  `tests/unit/rag.test.ts`   Retrieval limit, context formatting, and safe fallback tests.  
  `tests/unit/grounded-chat.test.ts`   Grounded prompt, context, fallback, and chat-provider behavior tests.  
  `tests/integration/knowledge-route.test.ts`   Database-backed knowledge CRUD and upload rejection tests.  
  `tests/integration/rag-retrieval.test.ts`   Database-backed chunk embedding and retrieval tests with injectable embeddings.  
  `tests/integration/chat-route.test.ts`   Chat session, grounded reply, message persistence, and rep-context integration tests.  
  `tests/e2e/smoke.spec.ts`   Browser E2E, including `/internal/knowledge` markdown upload/delete coverage.  
  `prisma/migrations/20260608231210_knowledge_doc_category_source/`   Knowledge document category and source migration.  
  `prisma/migrations/20260609022234_knowledge_chunks/`   Knowledge chunk table and pgvector embedding migration.  

## Queued Application Scope

  Scope   Purpose  
  ---   ---  
  `rankHackers.io/04 Implementation/Phases/Phase 05 - Dashboard/06 Advanced CRM Intelligence.md`   Next build queue item: chat-to-CRM extraction, lead scoring, pipeline stages, consent-aware tasks, summaries, attribution, risk flags, and next-best actions.  

## Current Folder Structure

```text
MailboxMoney/
  design/
  docs/
  prisma/
  rankHackers.io/
    00 Project Hub.md
    01 Strategy/
    02 Requirements/
    03 Architecture/
    04 Implementation/
      Phases/
        Phase 01 - Brand and Foundation/   # complete
        Phase 02 - Marketing Site/
        Phase 03 - QR Funnel MVP/
        Phase 04 - RAG and Compliance/
        Phase 05 - Dashboard/
        Phase 06 - Hermes Core/
        Phase 07 - Follow-Up and AI Voice/
        Phase 08 - Nas Connector/
        Phase 09 - Campaign Studio/
        Phase 10 - Production Readiness/
    05 Agent Ops/
    06 Tracking/
    07 Source References/
  scripts/
  src/
    app/
    lib/
  tests/
    unit/
    e2e/
```

## Local development defaults

- **App:** `http://localhost:3000`
- **Database:** `postgresql://rankhackers:rankhackers@localhost:5434/rankhackers`
- **Postgres data:** `.postgres-data/` (gitignored)
