# 03 Grounded Chat

## Objective

Upgrade chat from stub to grounded AI.

## Build Plan

- [x] Add OpenAI chat call.
- [x] Add system prompt requiring approved context.
- [x] Add intent classification.
- [x] Stream responses.
- [x] Save user and assistant messages.

## Implementation

- Chat provider: `src/lib/openai-chat.ts` — `gpt-4o-mini`, sync + stream, test injectable provider
- Grounded turns: `src/lib/grounded-chat.ts` — `produceGroundedChatTurn`, `streamGroundedChatTurn`, compliance system prompt
- Funnel wiring: `src/lib/funnel-chat.ts` — grounded replies + stream prepare/finalize helpers
- API: `src/app/api/chat/route.ts` — `stream: true` returns SSE (`token` + `complete` events)
- UI: `src/components/funnel/ChatWindow.tsx` — streams assistant tokens into the chat bubble
- Fallback: `src/lib/chat-responder.ts` placeholder when OpenAI unavailable

## Validation

- [x] AI answers from retrieved context.
- [x] AI refuses unknown claims via system prompt + empty-context instructions.
- [x] Intent tags include `product`, `business`, `nurture`, and `unknown`.
- [x] Chat streams assistant tokens over SSE.
- [x] Real funnel chat smoke returns `mode=grounded` and persists user + assistant messages.
- [x] Browser UI shows streamed grounded response and next-step CTAs with no console errors.
- [x] `npm run db:validate` passes.
- [x] `npm run db:generate` passes.
- [x] `npm run db:seed` passes.
- [x] `npm test` passes.
- [x] `npm run lint` passes.
- [x] `npm run test:e2e` passes.
- [x] `npm run build` passes.

## Notes

- Message requests default to `stream: true` from the funnel UI.
- JSON (non-stream) POST still works for tests and integrations.
- The agent is running with real OpenAI chat + RAG context locally.

## Done Criteria

This feature is complete when the funnel chat can answer and route from approved knowledge.

## Codex Validation

- Date: 2026-06-09
- Result: Passed with real RAG + OpenAI chat smoke and browser UI verification.
- Real smoke: streamed `/api/chat` response completed with `mode=grounded`, persisted three messages, and answered the income-guarantee question from approved disclaimer context.
- Browser QA: `/r/benjamin-smokovich` loaded cleanly, sent a prospect question, displayed grounded answer text, and showed next-step CTAs.
- Commands: `npm run db:validate`, `npm run db:generate`, `npm run db:seed`, `npm test`, `npm run lint`, `npm run test:e2e`, `npm run build`
- Fixes during validation: updated E2E assertion to test streamed-chat completion contract instead of brittle AI wording.

**Status:** Validated — ready for Feature 05 rebuttal engine.
