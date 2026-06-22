# 04 Chat Shell

## Objective

Create the first chat UI and session flow.

## Build Plan

- [x] Create `ChatWindow`.
- [x] Create `MessageBubble`.
- [x] Create message input.
- [x] Create stub `POST /api/chat`.
- [x] Persist basic `FunnelSession` and `Message` records when database is ready.

## Validation

- [x] User can enter message.
- [x] Stub response appears.
- [x] Session context includes rep slug.
- [x] Mobile layout remains usable.
- [x] `npm run db:validate` passes.
- [x] `npm run db:generate` passes.
- [x] `npm run db:seed` passes.
- [x] `npm test` passes.
- [x] `npm run lint` passes.
- [x] `npm run test:e2e` passes.
- [x] `npm run build` passes.

## Implementation

- API: `src/app/api/chat/route.ts` — starts, resumes, and appends funnel chat messages.
- Persistence: `src/lib/funnel-chat.ts` — creates `FunnelSession` and `Message` records with rep slug context.
- Responder: `src/lib/chat-responder.ts` and `src/lib/intent.ts` — placeholder intent classification and compliance-safe replies.
- UI: `src/components/funnel/ChatWindow.tsx`, `ChatShell.tsx`, and `MessageBubble.tsx`.
- Tests: `tests/unit/chat-responder.test.ts`, `tests/unit/funnel.test.tsx`, `tests/integration/chat-route.test.ts`, and E2E smoke.

## Codex Validation Notes

- Validated on June 8, 2026.
- Local Postgres was running on port `5434`.
- Full gate passed: `npm run db:validate`, `npm run db:generate`, `npm run db:seed`, `npm test`, `npm run lint`, `npm run test:e2e`, and `npm run build`.
- Test suite passed with 13 files and 48 tests.
- Playwright passed with 6 E2E tests, including funnel chat send-and-reply.
- Build registered `/api/chat` as a dynamic route.
- Direct API smoke confirmed `POST /api/chat` starts a Sofia session with a personalized opening assistant message.
- Direct API smoke confirmed sending a skeptical/pyramid message persists user and assistant messages, classifies `nurture`, and returns compliance-safe copy.
- Direct API smoke confirmed missing rep slug returns `404`.
- Browser QA confirmed `/r/benjamin-smokovich` lets a prospect type and send a message, shows the user bubble, shows assistant reply, stores the session key in `sessionStorage`, and has no console errors.
- Mobile QA at `375px` confirmed the chat remains usable with no horizontal overflow.

## Done Criteria

This feature is complete when a prospect can chat in the funnel with session context.

**Status:** Validated complete by Codex.
