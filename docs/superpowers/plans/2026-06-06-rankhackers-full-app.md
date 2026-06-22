# Rankhackers.io Full App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Rankhackers.io from the architecture diagram and `design/rankhackers-io.html` — marketing site first, then QR funnel, AI chat with RAG, conversion routing, Advanced CRM Intelligence, follow-up, Master Dashboard (team tree), and AI calling + rebuttals panel below the tree.

**Architecture:** Next.js 16 (App Router) monorepo-style single app. Marketing page is static React components with CSS ported from the HTML mockup. Prospect funnel at `/r/[slug]`. API routes for chat (streaming), conversions, CRM intelligence, dashboard, Hermes policy/approvals, and official integration connectors. PostgreSQL + Prisma for persistence. RAG via OpenAI embeddings + pgvector. Nas.com/Nas.io integration is optional and connector-based, using official/partner API access only.

**Tech Stack:** Next.js 16, TypeScript, Prisma, PostgreSQL (Docker), OpenAI API, Vitest, Playwright (visual regression for marketing page)

**Requirements reference:** `docs/specs/requirements.md` · **Diagrams:** `docs/specs/architecture-diagram.md`

---

## File Structure (target)

```
MailboxMoney/
├── design/
│   └── rankhackers-io.html          # Design reference (do not delete)
├── docs/
│   ├── specs/requirements.md
│   └── superpowers/plans/...
├── prisma/
│   └── schema.prisma
├── public/
│   └── fonts/                      # optional self-hosted Montserrat
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx                # Marketing landing
│   │   ├── globals.css             # Ported from design HTML
│   │   ├── (auth)/login/page.tsx
│   │   ├── dashboard/page.tsx
│   │   ├── r/[slug]/page.tsx       # Prospect funnel
│   │   └── api/
│   │       ├── chat/route.ts
│   │       ├── conversions/route.ts
│   │       ├── dashboard/tree/route.ts
│   │       ├── dashboard/kpis/route.ts
│   │       ├── crm/
│   │       │   ├── leads/route.ts
│   │       │   ├── pipeline/route.ts
│   │       │   └── next-actions/route.ts
│   │       ├── qr/[slug]/route.ts
│   │       ├── calls/route.ts
│   │       ├── rebuttals/route.ts
│   │       ├── rebuttals/match/route.ts
│   │       ├── dashboard/calls-summary/route.ts
│   │       ├── hermes/
│   │       │   ├── authorization/route.ts
│   │       │   ├── actions/route.ts
│   │       │   ├── approvals/route.ts
│   │       │   └── audit/route.ts
│   │       ├── integrations/
│   │       │   └── nas/
│   │       │       ├── health/route.ts
│   │       │       └── connect/route.ts
│   │       └── webhooks/
│   │           └── twilio/voice/route.ts
│   ├── components/
│   │   ├── marketing/              # Nav, Hero, Menu, Intro, How, Features, Dash, Stories, CTA, Footer
│   │   ├── chat/                   # ChatWindow, MessageBubble, QrShare
│   │   └── dashboard/            # TeamTree, KpiCards, AiCallsPanel, RebuttalLibrary
│   ├── lib/
│   │   ├── db.ts
│   │   ├── auth.ts
│   │   ├── rag.ts
│   │   ├── intent.ts
│   │   ├── rebuttals.ts
│   │   ├── voice.ts
│   │   ├── followup.ts
│   │   ├── crm.ts
│   │   ├── crm-extraction.ts
│   │   ├── hermes.ts
│   │   ├── policy.ts
│   │   └── nas.ts
│   ├── integrations/
│   │   └── nas/
│   │       ├── connector.ts
│   │       └── types.ts
│   └── styles/
│       └── tokens.css              # CSS variables from :root
├── tests/
│   ├── unit/
│   └── e2e/
├── docker-compose.yml              # Postgres
├── package.json
└── vitest.config.ts
```

---

## Phase 0 — Repository hygiene (DONE)

- [x] Delete `rankhackers-io (3).html`
- [x] Move `rankhackers-io (4).html` → `design/rankhackers-io.html`
- [x] Write `docs/specs/requirements.md`

---

### Task 1: Scaffold Next.js project

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `.gitignore`, `docker-compose.yml`

- [ ] **Step 1: Initialize Next.js**

Run from repo root:

```bash
cd c:\Users\I868004\Desktop\MailboxMoney
npx create-next-app@latest . --typescript --eslint --app --src-dir --import-alias "@/*" --use-npm --no-tailwind
```

When prompted about existing files, allow merge/continue.

Expected: `package.json` with `next` dependency.

- [ ] **Step 2: Add Postgres via Docker**

Create `docker-compose.yml`:

```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: rankhackers
      POSTGRES_PASSWORD: rankhackers
      POSTGRES_DB: rankhackers
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
volumes:
  pgdata:
```

Run: `docker compose up -d`
Expected: container `db` running on port 5432.

- [ ] **Step 3: Add env template**

Create `.env.example`:

```
DATABASE_URL="postgresql://rankhackers:rankhackers@localhost:5432/rankhackers"
OPENAI_API_KEY=""
NAS_API_BASE_URL=""
NAS_CLIENT_ID=""
NAS_CLIENT_SECRET=""
NAS_PARTNER_API_ENABLED="false"
DEFAULT_SPONSOR_SLUG="benjamin-smokovich"
```

Copy to `.env.local` (do not commit).

- [ ] **Step 4: Verify dev server**

Run: `npm run dev`
Expected: Next.js ready at `http://localhost:3000`

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json tsconfig.json next.config.ts src/ .gitignore docker-compose.yml .env.example
git commit -m "chore: scaffold Next.js app with Postgres"
```

---

### Task 2: Port design tokens and global CSS

**Files:**
- Create: `src/styles/tokens.css`
- Create: `src/app/globals.css`
- Modify: `src/app/layout.tsx`

- [ ] **Step 1: Write failing test for CSS variables**

Create `tests/unit/tokens.test.ts`:

```typescript
import { readFileSync } from "fs";
import { resolve } from "path";

describe("design tokens", () => {
  it("defines core Rankhackers colors", () => {
    const css = readFileSync(resolve("src/styles/tokens.css"), "utf8");
    expect(css).toContain("--green:#1CA7EC");
    expect(css).toContain("--teal-900:#0A0E15");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/tokens.test.ts`
Expected: FAIL — file not found

- [ ] **Step 3: Extract tokens from design HTML**

Create `src/styles/tokens.css` — copy the `:root { ... }` block from `design/rankhackers-io.html` lines 11–26.

Create `src/app/globals.css`:

```css
@import "../styles/tokens.css";

/* Paste remaining <style> rules from design/rankhackers-io.html (lines 27–357), excluding :root */
```

- [ ] **Step 4: Wire layout**

`src/app/layout.tsx`:

```tsx
import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";

const montserrat = Montserrat({ subsets: ["latin"], weight: ["400","500","600","700","800"], style: ["normal","italic"] });

export const metadata: Metadata = {
  title: "Rankhackers.io — AI that builds your downline while you sleep",
  description: "AI lead engine for network marketers",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={montserrat.className}>{children}</body>
    </html>
  );
}
```

- [ ] **Step 5: Add Vitest**

Run: `npm i -D vitest @vitejs/plugin-react`
Create `vitest.config.ts`:

```typescript
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: { environment: "node" },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
```

Add to `package.json` scripts: `"test": "vitest run"`

Run: `npm test`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/styles/tokens.css src/app/globals.css src/app/layout.tsx vitest.config.ts tests/unit/tokens.test.ts package.json package-lock.json
git commit -m "feat: port Rankhackers design tokens and global CSS"
```

---

### Task 3: Marketing — Nav + Hero components

**Files:**
- Create: `src/components/marketing/Nav.tsx`
- Create: `src/components/marketing/Hero.tsx`
- Create: `src/components/marketing/ChevronLogo.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Write component render test**

Create `tests/unit/hero.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import Hero from "@/components/marketing/Hero";

describe("Hero", () => {
  it("shows primary CTA", () => {
    render(<Hero />);
    expect(screen.getByRole("link", { name: /get your ai funnel/i })).toBeTruthy();
  });
});
```

Run: `npm i -D @testing-library/react @testing-library/jest-dom jsdom`
Update `vitest.config.ts` test environment to `jsdom`.

Run: `npx vitest run tests/unit/hero.test.tsx`
Expected: FAIL

- [ ] **Step 2: Implement ChevronLogo + Nav**

Port HTML from `design/rankhackers-io.html` lines 362–380 into `Nav.tsx`. Extract chevron markup into `ChevronLogo.tsx`.

- [ ] **Step 3: Implement Hero**

Port lines 382–435. Use `"use client"` for Hero because of rotating headline `useEffect`.

Rotating headlines array (from HTML line 874–878):

```typescript
const LINES = [
  <>Stop chasing prospects.<br /><em>Let AI close them.</em></>,
  <>Your funnel never sleeps.<br /><em>Even when you do.</em></>,
  <>One QR code.<br /><em>A whole team, built.</em></>,
];
```

- [ ] **Step 4: Wire page**

`src/app/page.tsx`:

```tsx
import Nav from "@/components/marketing/Nav";
import Hero from "@/components/marketing/Hero";

export default function Home() {
  return (
    <>
      <Nav />
      <Hero />
    </>
  );
}
```

- [ ] **Step 5: Run tests**

Run: `npm test`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/marketing/ src/app/page.tsx tests/unit/hero.test.tsx vitest.config.ts
git commit -m "feat: add marketing Nav and Hero from design mockup"
```

---

### Task 4: Marketing — Platform carousel (menu section)

**Files:**
- Create: `src/components/marketing/PlatformMenu.tsx`
- Create: `src/hooks/useCarouselScroll.ts`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Write hook test**

`tests/unit/useCarouselScroll.test.ts` — mock element `scrollLeft`, `scrollWidth`, `clientWidth`; assert `prevDisabled` true at start.

- [ ] **Step 2: Implement `useCarouselScroll`**

```typescript
export function useCarouselScroll(trackRef: React.RefObject<HTMLDivElement | null>) {
  const [prevDisabled, setPrevDisabled] = useState(true);
  const [nextDisabled, setNextDisabled] = useState(false);
  const step = () => Math.min((trackRef.current?.clientWidth ?? 0) * 0.8, 380);
  // scrollBy, update on scroll/resize — port from HTML lines 851–867
  return { prevDisabled, nextDisabled, scrollPrev, scrollNext };
}
```

- [ ] **Step 3: Port mcard items (add 7th card)**

Copy card markup from `design/rankhackers-io.html` lines 450–645 into `PlatformMenu.tsx`. Add an **AI Calling & Rebuttals** card (phone + speech-bubble SVG, copy from `docs/specs/requirements.md` §2.5) between Smart Follow-up and Team Tree. Keep SVG backgrounds inline.

- [ ] **Step 4: Add to page + commit**

```bash
git commit -m "feat: add platform carousel section"
```

---

### Task 5: Marketing — remaining sections

**Files:**
- Create: `src/components/marketing/Intro.tsx`
- Create: `src/components/marketing/HowItWorks.tsx`
- Create: `src/components/marketing/Features.tsx`
- Create: `src/components/marketing/DashboardPreview.tsx`
- Create: `src/components/marketing/Testimonials.tsx`
- Create: `src/components/marketing/Cta.tsx`
- Create: `src/components/marketing/Footer.tsx`
- Create: `src/hooks/useScrollReveal.ts`
- Create: `src/hooks/useCountUp.ts`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Port `useScrollReveal`**

Client hook — IntersectionObserver from HTML lines 822–826. Adds class `in` to `.reveal` elements.

- [ ] **Step 2: Port `useCountUp`**

From HTML lines 828–845.

- [ ] **Step 3: Create each section component**

One component per HTML section (lines 649–814). Preserve IDs: `#about`, `#how`, `#features`, `#dashboard`, `#stories`, `#cta`. In `Features.tsx`, add a 7th card for **AI Calling & Rebuttals**. In `DashboardPreview.tsx`, add a compact **Recent AI Calls** strip below the tree mockup (3 rows: name, status, outcome).

- [ ] **Step 4: Compose full page**

`page.tsx` imports all sections in order matching design file.

- [ ] **Step 5: Manual visual check**

Run: `npm run dev`
Open `http://localhost:3000` side-by-side with `design/rankhackers-io.html` in browser.
Expected: layout, colors, animations match.

- [ ] **Step 6: Commit**

```bash
git commit -m "feat: complete marketing landing page sections"
```

---

### Task 6: Marketing — mobile nav + Playwright snapshot

**Files:**
- Create: `src/components/marketing/MobileNav.tsx`
- Modify: `src/components/marketing/Nav.tsx`
- Create: `tests/e2e/marketing.spec.ts`
- Create: `playwright.config.ts`

- [ ] **Step 1: Mobile menu**

Toggle `.nav-links` visibility on menu button click (HTML has `.menu-btn` at 900px breakpoint).

- [ ] **Step 2: Playwright test**

```typescript
import { test, expect } from "@playwright/test";

test("marketing hero visible", async ({ page }) => {
  await page.goto("http://localhost:3000");
  await expect(page.getByRole("heading", { name: /stop chasing prospects/i })).toBeVisible();
});
```

Run: `npx playwright test`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git commit -m "test: add marketing e2e and mobile nav"
```

---

### Task 7: Prisma schema + seed data

**Files:**
- Create: `prisma/schema.prisma`
- Create: `prisma/seed.ts`
- Create: `src/lib/db.ts`

- [ ] **Step 1: Install Prisma**

Run: `npm i prisma @prisma/client && npx prisma init`

- [ ] **Step 2: Define schema**

```prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["postgresqlExtensions"]
}

datasource db {
  provider   = "postgresql"
  url        = env("DATABASE_URL")
  extensions = [vector]
}

model User {
  id        String   @id @default(cuid())
  email     String   @unique
  name      String
  role      Role     @default(REP)
  sponsorId String?
  sponsor   User?    @relation("Team", fields: [sponsorId], references: [id])
  downline  User[]   @relation("Team")
  profile   RepProfile?
  createdAt DateTime @default(now())
}

enum Role { REP ADMIN }

model RepProfile {
  id          String @id @default(cuid())
  userId      String @unique
  user        User   @relation(fields: [userId], references: [id])
  slug        String @unique
  displayName String
  story       String?
}

model FunnelSession {
  id        String   @id @default(cuid())
  repId     String
  intent    String?
  status    String   @default("active")
  messages  Message[]
  createdAt DateTime @default(now())
}

model Message {
  id        String   @id @default(cuid())
  sessionId String
  session   FunnelSession @relation(fields: [sessionId], references: [id])
  role      String
  content   String
  createdAt DateTime @default(now())
}

model Conversion {
  id        String   @id @default(cuid())
  sessionId String?
  type      String
  amount    Float?
  volume    Float?
  sponsorId String
  createdAt DateTime @default(now())
}

model KnowledgeDoc {
  id        String   @id @default(cuid())
  title     String
  content   String
  embedding Unsupported("vector(1536)")?
  createdAt DateTime @default(now())
}

model FollowUpJob {
  id          String   @id @default(cuid())
  sessionId   String
  scheduledAt DateTime
  channel     String
  status      String   @default("pending")
}
```

- [ ] **Step 3: Seed Benjamin Smokovich + sample tree**

`prisma/seed.ts` creates admin user `benjamin-smokovich`, 4 downline reps, sample conversions matching dashboard mockup numbers.

Run: `npx prisma migrate dev --name init && npx prisma db seed`

- [ ] **Step 4: Commit**

```bash
git commit -m "feat: add Prisma schema and seed data"
```

---

### Task 8: Prospect funnel page `/r/[slug]`

**Files:**
- Create: `src/app/r/[slug]/page.tsx`
- Create: `src/components/chat/ChatWindow.tsx`
- Create: `src/components/chat/QrCard.tsx`
- Create: `src/lib/reps.ts`

- [ ] **Step 1: Write test for rep lookup**

`tests/unit/reps.test.ts`:

```typescript
import { getRepBySlug } from "@/lib/reps";

it("returns null for unknown slug", async () => {
  expect(await getRepBySlug("nonexistent")).toBeNull();
});
```

- [ ] **Step 2: Implement `getRepBySlug`**

Query `RepProfile` by slug; return `{ id, displayName, slug }`.

- [ ] **Step 3: Build funnel page**

Simplified hero: rep name, QR card (real QR via `qrcode` npm package), embedded `ChatWindow`.

Install: `npm i qrcode @types/qrcode`

`QrCard` generates PNG data URL for `https://rankhackers.io/r/{slug}`.

- [ ] **Step 4: ChatWindow UI (static first)**

Message list + input; sends to `POST /api/chat` (stub echoes).

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: add prospect funnel page with QR and chat shell"
```

---

### Task 9: AI chat API with RAG

**Files:**
- Create: `src/app/api/chat/route.ts`
- Create: `src/lib/rag.ts`
- Create: `src/lib/intent.ts`
- Test: `tests/unit/intent.test.ts`

- [ ] **Step 1: Intent classifier test**

```typescript
import { classifyIntent } from "@/lib/intent";

it("detects business intent", () => {
  expect(classifyIntent("I want to join and build a team")).toBe("business");
});
```

- [ ] **Step 2: Implement `classifyIntent`**

Keyword + simple rules:
- `product` — buy, price, try, sample
- `business` — join, income, team, side hustle
- `nurture` — skeptical, not sure, maybe later

- [ ] **Step 3: Implement `rag.ts`**

```typescript
export async function retrieveContext(query: string, limit = 5): Promise<string> {
  // embed query via OpenAI text-embedding-3-small
  // pgvector similarity search on KnowledgeDoc
  // return concatenated chunks
}
```

- [ ] **Step 4: Chat route (streaming)**

```typescript
// POST { sessionId, message, repSlug }
// 1. load/create FunnelSession
// 2. retrieveContext(message)
// 3. OpenAI chat completion with system prompt:
//    "You are Rank Assistant. Only use provided context. Route product vs business."
// 4. save messages, update session.intent
// 5. stream response via ReadableStream
```

- [ ] **Step 5: Run tests + manual chat**

Expected: grounded reply when seed doc contains product info.

- [ ] **Step 6: Commit**

```bash
git commit -m "feat: add RAG-powered streaming chat API"
```

---

### Task 10: Conversion routing (purchase + business signup)

**Files:**
- Create: `src/app/api/conversions/route.ts`
- Create: `src/components/chat/ConversionActions.tsx`
- Create: `src/lib/sponsor.ts`

- [ ] **Step 1: Sponsor resolution test**

```typescript
import { resolveSponsorId } from "@/lib/sponsor";

it("defaults to Benjamin when no rep context", () => {
  expect(resolveSponsorId(null)).toBe("benjamin-user-id");
});
```

- [ ] **Step 2: Implement conversion API**

```typescript
// POST { sessionId, type: "purchase"|"signup", amount?, volume? }
// resolveSponsorId from session rep → fallback DEFAULT_SPONSOR_SLUG
// insert Conversion
```

- [ ] **Step 3: Show CTAs in chat when intent known**

`ConversionActions` renders:
- "Buy now" → external product URL (env `PRODUCT_CHECKOUT_URL`)
- "Join the business" → `/signup?sponsor={sponsorId}`

- [ ] **Step 4: Commit**

```bash
git commit -m "feat: add conversion routing with sponsor attribution"
```

---

### Task 10A: Advanced CRM Intelligence

**Files:**
- Create: `src/lib/crm.ts`
- Create: `src/lib/crm-extraction.ts`
- Create: `src/app/api/crm/leads/route.ts`
- Create: `src/app/api/crm/leads/[id]/route.ts`
- Create: `src/app/api/crm/leads/[id]/tasks/route.ts`
- Create: `src/app/api/crm/leads/[id]/notes/route.ts`
- Create: `src/app/api/crm/leads/[id]/consent/route.ts`
- Create: `src/app/api/crm/leads/[id]/extract/route.ts`
- Create: `src/app/api/crm/pipeline/route.ts`
- Create: `src/app/api/crm/next-actions/route.ts`
- Create or modify: dashboard CRM components for pipeline, lead detail, tasks, summaries, consent, attribution, and risk flags
- Modify: `prisma/schema.prisma`, `prisma/seed.ts`, `src/app/api/chat/route.ts`, `src/lib/funnel-chat.ts`
- Test: CRM extraction, consent gating, stage updates, task creation, score calculation, risk flags, and dashboard display

- [ ] **Step 1: Add CRM intelligence data model**

Add lead profile, lead signal, stage history, task, note, score, conversation summary, extraction result, consent record linkage, and attribution touch support.

- [ ] **Step 2: Add extraction tests first**

Expected extraction from chat:
- volunteered name, email, phone, location/timezone, and preferred contact method
- intent: product buyer, business prospect, existing rep, support, skeptical, or nurture
- stage: new, engaged, hot, booked, purchased, joined, nurture, closed, or do-not-contact
- objections: price, MLM/scam, time, partner/spouse, skepticism, proof, product fit, or not ready
- interest signals, next-best action, risk flags, confidence, and evidence snippets

- [ ] **Step 3: Implement extraction guardrails**

Capture only volunteered or clearly implied information. Do not infer protected traits, sensitive personal attributes, health conditions, income level, family status, politics, or religion. Do not create outbound email, SMS, or call tasks unless channel-specific consent exists.

- [ ] **Step 4: Persist without unsafe overwrites**

AI extraction can enrich missing fields or propose review updates, but it must not silently overwrite verified rep edits with lower-confidence values.

- [ ] **Step 5: Add CRM APIs**

Implement lead list, lead detail, update, tasks, notes, consent, extraction refresh, pipeline summary, and next-best-action endpoints.

- [ ] **Step 6: Upgrade dashboard CRM**

Add pipeline filters for stage, intent, score, objection, consent, and next action. Add lead detail timeline with summary, captured fields, tasks, notes, consent ledger, attribution, and risk flags.

- [ ] **Step 7: Commit**

```bash
git commit -m "feat: add advanced CRM intelligence"
```

---

### Task 11: Hermes follow-up queue + Nas connector

**Files:**
- Create: `src/lib/followup.ts`
- Create: `src/lib/hermes.ts`
- Create: `src/lib/policy.ts`
- Create: `src/integrations/nas/types.ts`
- Create: `src/integrations/nas/connector.ts`
- Create: `src/app/api/hermes/authorization/route.ts`
- Create: `src/app/api/hermes/actions/route.ts`
- Create: `src/app/api/hermes/approvals/route.ts`
- Create: `src/app/api/hermes/audit/route.ts`
- Create: `src/app/api/integrations/nas/health/route.ts`
- Create: `src/app/api/integrations/nas/connect/route.ts`
- Create: `src/app/api/cron/followup/route.ts`
- Create: `docs/agents/hermes.skill.md`
- Create: `docs/agents/nas-connector.skill.md`
- Create: `.cursor/rules/hermes.mdc`
- Create: `.cursor/rules/nas-connector.mdc`

- [ ] **Step 1: Schedule follow-up test**

```typescript
import { scheduleNurtureSequence } from "@/lib/followup";

it("creates 4 jobs", async () => {
  const jobs = await scheduleNurtureSequence("session-1");
  expect(jobs).toHaveLength(4);
});
```

- [ ] **Step 2: Add Hermes policy tests**

```typescript
import { evaluateHermesAction } from "@/lib/policy";

it("requires approval for SMS follow-up", () => {
  const decision = evaluateHermesAction({ actionType: "send_sms_followup", ownerId: "owner-1", riskLevel: "high" });
  expect(decision.status).toBe("approval_required");
});

it("blocks genealogy changes", () => {
  const decision = evaluateHermesAction({ actionType: "modify_tree_placement", ownerId: "owner-1", riskLevel: "critical" });
  expect(decision.status).toBe("blocked");
});
```

- [ ] **Step 3: Implement nurture scheduler**

Delays: 1h, 24h, 72h, 7d from `now`.

- [ ] **Step 4: Implement Hermes policy gate**

`src/lib/policy.ts`:

```typescript
export type PolicyStatus = "allowed" | "approval_required" | "blocked";

export type HermesActionRequest = {
  actionType: string;
  ownerId: string;
  targetId?: string;
  payloadSummary?: string;
  riskLevel: "low" | "medium" | "high" | "critical";
};

export function evaluateHermesAction(request: HermesActionRequest): { status: PolicyStatus; reason: string } {
  const forbidden = ["modify_tree_placement", "scrape_nas", "unsupported_claim", "fake_testimonial"];
  const approvalRequired = ["launch_ad", "send_sms_followup", "schedule_ai_call", "publish_social_post", "external_platform_action", "bulk_outreach"];

  if (forbidden.includes(request.actionType)) return { status: "blocked", reason: "Action is forbidden in v1." };
  if (approvalRequired.includes(request.actionType)) return { status: "approval_required", reason: "Owner approval is required in v1." };
  return { status: "allowed", reason: "Action is allowed by default policy." };
}
```

- [ ] **Step 5: Implement Nas connector**

```typescript
export type ConnectorHealth = "not_connected" | "healthy" | "error";

export interface CommunityPlatformConnector {
  getHealth(): Promise<{ status: ConnectorHealth; message?: string }>;
  createReferralDestination(repId: string): Promise<{ url: string }>;
  getOrders(since: Date): Promise<unknown[]>;
  getMembers(since: Date): Promise<unknown[]>;
  syncLead(lead: unknown): Promise<{ ok: boolean; skipped?: boolean }>;
}

export class NasConnector implements CommunityPlatformConnector {
  async getHealth() {
    if (process.env.NAS_PARTNER_API_ENABLED !== "true") {
      return { status: "not_connected" as const, message: "Official Nas partner API credentials are not configured." };
    }
    return { status: "healthy" as const };
  }

  async createReferralDestination(repId: string) {
    return { url: `https://rankhackers.io/r/${repId}` };
  }

  async getOrders() { return []; }
  async getMembers() { return []; }
  async syncLead() { return { ok: true, skipped: process.env.NAS_PARTNER_API_ENABLED !== "true" }; }
}
```

- [ ] **Step 6: Cron route processes pending jobs**

Mark sent only after the channel passes consent and Hermes policy checks. Optional Nas sync calls `NasConnector.syncLead`, which returns skipped unless official credentials are configured.

- [ ] **Step 7: Commit**

```bash
git commit -m "feat: add Hermes-gated follow-up and Nas connector"
```

---

### Task 12: Master Dashboard (live data)

**Files:**
- Create: `src/app/dashboard/page.tsx`
- Create: `src/components/dashboard/TeamTree.tsx`
- Create: `src/components/dashboard/KpiCards.tsx`
- Create: `src/app/api/dashboard/tree/route.ts`
- Create: `src/app/api/dashboard/kpis/route.ts`

- [ ] **Step 1: Tree API test**

Seed data → `GET /api/dashboard/tree` returns nested nodes with `signups`, `volume`, `saleValue`.

- [ ] **Step 2: Implement tree builder**

Recursive query from current user down `sponsorId` relations; aggregate `Conversion` metrics per node.

- [ ] **Step 3: Dashboard UI (tree + KPIs only)**

Port visual from `DashboardPreview.tsx` but wire to real API. Tree component supports expand/collapse per leg. Leave a `dashboard-calls-slot` section below the tree for Task 13.

- [ ] **Step 4: Auth gate**

Protect `/dashboard` — redirect to `/login` if no session (NextAuth or simple cookie session from Task 14).

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: add live Master Dashboard with team tree"
```

---

### Task 13: AI calling + rebuttal engine (below team tree)

**Files:**
- Create: `src/lib/rebuttals.ts`
- Create: `src/lib/voice.ts`
- Create: `src/app/api/rebuttals/route.ts`
- Create: `src/app/api/rebuttals/match/route.ts`
- Create: `src/app/api/calls/route.ts`
- Create: `src/app/api/webhooks/twilio/voice/route.ts`
- Create: `src/app/api/dashboard/calls-summary/route.ts`
- Create: `src/components/dashboard/AiCallsPanel.tsx`
- Create: `src/components/dashboard/RebuttalLibrary.tsx`
- Modify: `prisma/schema.prisma`, `prisma/seed.ts`
- Modify: `src/app/dashboard/page.tsx`
- Modify: `src/lib/followup.ts`, `src/app/api/chat/route.ts`
- Test: `tests/unit/rebuttals.test.ts`, `tests/unit/voice.test.ts`

- [ ] **Step 1: Extend Prisma schema**

Add to `prisma/schema.prisma`:

```prisma
model Rebuttal {
  id              String   @id @default(cuid())
  title           String
  tags            String[]
  script          String
  complianceNote  String?
  usageCount      Int      @default(0)
  createdAt       DateTime @default(now())
}

model AiCall {
  id                String    @id @default(cuid())
  sessionId         String
  phone             String
  status            String    @default("scheduled")
  outcome           String?
  durationSec       Int?
  transcriptSummary String?
  rebuttalIds       String[]
  scheduledAt       DateTime
  completedAt       DateTime?
  createdAt         DateTime  @default(now())
}
```

Run: `npx prisma migrate dev --name add-calls-rebuttals`

- [ ] **Step 2: Write failing rebuttal match test**

`tests/unit/rebuttals.test.ts`:

```typescript
import { matchRebuttal } from "@/lib/rebuttals";

const SEED = [
  { id: "r1", tags: ["price"], script: "I hear you on budget — let me break down cost per day." },
  { id: "r2", tags: ["scam_skepticism"], script: "Totally fair to be cautious. Here is how members actually get paid." },
];

it("matches price objection", () => {
  const hit = matchRebuttal("This sounds too expensive for me", SEED);
  expect(hit?.id).toBe("r1");
});
```

Run: `npx vitest run tests/unit/rebuttals.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `matchRebuttal`**

`src/lib/rebuttals.ts` — keyword map per tag + fallback to RAG similarity on `Rebuttal.script`:

```typescript
const TAG_KEYWORDS: Record<string, string[]> = {
  price: ["expensive", "cost", "money", "afford", "budget"],
  scam_skepticism: ["scam", "pyramid", "sketchy", "legit", "trust"],
  no_time: ["no time", "too busy", "busy"],
};

export function matchRebuttal(text: string, rebuttals: RebuttalRow[]): RebuttalRow | null {
  const lower = text.toLowerCase();
  for (const [tag, words] of Object.entries(TAG_KEYWORDS)) {
    if (words.some((w) => lower.includes(w))) {
      const hit = rebuttals.find((r) => r.tags.includes(tag));
      if (hit) return hit;
    }
  }
  return null;
}
```

Seed 6 default rebuttals in `prisma/seed.ts` (price, scam, no_time, spouse, tried_mlm, product_doubt).

- [ ] **Step 4: Wire rebuttals into chat API**

In `src/app/api/chat/route.ts`, after user message:

```typescript
const rebuttal = await findAndIncrementRebuttal(message);
const systemExtra = rebuttal
  ? `Prospect raised an objection. Use this approved rebuttal (do not embellish): ${rebuttal.script}`
  : "";
```

- [ ] **Step 5: Implement voice stub + Twilio webhook**

`src/lib/voice.ts`:

```typescript
export async function scheduleAiCall(sessionId: string, phone: string) {
  // create AiCall row status=scheduled
  // if TWILIO_* env set, POST to Twilio calls API; else stub { ok: true, stub: true }
}

export function buildTwimlGreeting(repName: string, rebuttalScript?: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">Hi, this is the Rank Assistant calling on behalf of ${repName}. Do you have a quick minute?</Say>
  <Gather input="speech" action="/api/webhooks/twilio/voice" method="POST"/>
</Response>`;
}
```

`src/app/api/webhooks/twilio/voice/route.ts` — parse `SpeechResult`, call `matchRebuttal`, respond with `<Say>` rebuttal or transfer/end.

- [ ] **Step 6: Calls API + follow-up escalation**

`POST /api/calls` — `{ sessionId, phone }` → `scheduleAiCall`.

In `src/lib/followup.ts`, after 24h email job with no conversion:

```typescript
if (session.phone) await scheduleAiCall(session.id, session.phone);
```

- [ ] **Step 7: Dashboard panels below tree**

`src/app/dashboard/page.tsx`:

```tsx
<TeamTree />
<section className="dashboard-calls-slot">
  <AiCallsPanel />
  <RebuttalLibrary />
</section>
```

`AiCallsPanel` — table: prospect, status, outcome, duration; fetches `GET /api/calls`.
`RebuttalLibrary` — tag filters, script list, inline edit for admin; fetches `GET /api/rebuttals`.

- [ ] **Step 8: Run tests**

Run: `npm test`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add prisma/ src/lib/rebuttals.ts src/lib/voice.ts src/app/api/calls src/app/api/rebuttals src/app/api/webhooks/twilio src/components/dashboard/AiCallsPanel.tsx src/components/dashboard/RebuttalLibrary.tsx tests/unit/rebuttals.test.ts
git commit -m "feat: add AI calling and rebuttal engine below dashboard tree"
```

---

### Task 14: Rep auth + QR download

**Files:**
- Create: `src/app/(auth)/login/page.tsx`
- Create: `src/app/api/auth/[...nextauth]/route.ts` (or custom session)
- Create: `src/app/api/qr/[slug]/route.ts`
- Create: `src/app/dashboard/qr/page.tsx`

- [ ] **Step 1: Install NextAuth**

`npm i next-auth @auth/prisma-adapter`

Credentials provider for v1 (email/password in seed).

- [ ] **Step 2: Login page**

Match marketing button styles; form posts to NextAuth.

- [ ] **Step 3: QR download endpoint**

`GET /api/qr/[slug]` returns `image/png` QR encoding funnel URL.

- [ ] **Step 4: Dashboard QR section**

Rep sees their slug, preview, download button, copy-link.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: add rep auth and QR code generation"
```

---

### Task 15: Knowledge base admin upload

**Files:**
- Create: `src/app/dashboard/knowledge/page.tsx`
- Create: `src/app/api/knowledge/upload/route.ts`

- [ ] **Step 1: Upload API**

Accept `.txt` and `.md` (v1); chunk by 500 tokens; embed and store in `KnowledgeDoc`.

- [ ] **Step 2: Admin UI**

Simple form: title + file upload + list of docs.

- [ ] **Step 3: Verify RAG uses new docs**

Upload product FAQ → ask chat → answer cites FAQ content.

- [ ] **Step 4: Commit**

```bash
git commit -m "feat: add knowledge base upload for RAG"
```

---

### Task 16: Final verification + README

**Files:**
- Create: `README.md`

- [ ] **Step 1: Run full test suite**

```bash
npm test
npx playwright test
npx prisma migrate deploy
```

Expected: all pass

- [ ] **Step 2: MVP acceptance checklist** (from `docs/specs/requirements.md` §8)

Manually verify all 8 criteria (including AI calls + rebuttals).

- [ ] **Step 3: README with run instructions**

```markdown
## Run locally
docker compose up -d
cp .env.example .env.local
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

- [ ] **Step 4: Commit**

```bash
git commit -m "docs: add README and verify MVP acceptance"
```

---

## Spec Coverage Self-Review

| Requirement | Task |
|-------------|------|
| QR funnel entry | 8, 14 |
| The Hook landing + chat | 5, 8 |
| AI + RAG | 9, 15 |
| QR on landing + in chat | 8, 14 |
| Purchase path | 10 |
| Business signup under sponsor | 10 |
| Advanced CRM Intelligence | 10A |
| Follow-up / retarget | 11 |
| Nas official connector | 11 |
| Master Dashboard tree | 12 |
| AI calling + rebuttals (below tree) | 13 |
| Marketing site from HTML | 2–6 |
| Single design file | Phase 0 |
| Benjamin Smokovich default | 7, 10 |

**Gaps (post-MVP):** Done-For-You Ads UI, full Nas.com/Nas.io two-way sync if official partner access is granted, payment processor webhooks, production Twilio number provisioning UI.

---

## Suggested Execution Order

Execute Tasks 1–6 first (marketing site only — visible progress). Then 7–10 (core funnel value). Then 10A (Advanced CRM Intelligence) before Hermes/follow-up so automation has clean, consent-aware lead context. Then 11–13 (follow-up → dashboard tree → AI calls/rebuttals). Then 14–16 (auth, knowledge base, polish).

**Estimated commits:** 17 (one per task minimum, including 10A).
