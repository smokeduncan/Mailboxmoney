# 05 Rebuttal Engine

## Objective

Create approved objection handling for chat and AI voice.

## Build Plan

- [x] Add `Rebuttal` model.
- [x] Seed common objections.
- [x] Add `matchRebuttal`.
- [x] Add `POST /api/rebuttals/match`.
- [x] Wire matched rebuttals into chat prompts.

## Validation

- [x] Price objection matches price rebuttal.
- [x] Scam/pyramid skepticism matches compliance-safe rebuttal.
- [x] Usage count increments.
- [x] AI cannot embellish beyond approved script.

## Done Criteria

This feature is complete when common objections route to approved rebuttals.

## Implementation Notes

- Library: `src/lib/rebuttal.ts` — tag matching, seed data, usage tracking.
- API: `POST /api/rebuttals/match` with optional `recordUsage`.
- Chat: `src/lib/grounded-chat.ts` injects matched rebuttal scripts into the system prompt and falls back to the approved script when the model is unavailable.
- Seed: `npm run db:seed` upserts default price, scam/pyramid, think-about-it, and trust objections.
