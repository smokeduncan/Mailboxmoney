# 06 Motion Polish

## Objective

Make the Rankhackers.io marketing site feel more premium, intentional, and product-like by improving animation pacing, sequencing, interaction feedback, and accessibility.

## Current Motion Inventory

- Hero background uses slow aurora mesh blobs.
- Logo chevrons animate on hover.
- Hero headline rotates through value propositions.
- Phone mockup floats and chat bubbles reveal in sequence.
- QR card floats near the hero phone.
- Platform carousel scrolls horizontally with expanding hover cards.
- Step, feature, testimonial, and dashboard sections use reveal transitions.
- KPI numbers use count-up animation.
- Reduced-motion CSS exists and should remain mandatory.

## Improvement Opportunities

- [x] Add shared motion tokens for durations, easing curves, reveal distance, and stagger timing.
- [x] Replace scattered hard-coded timings with reusable variables.
- [x] Make the hero entrance sequence feel orchestrated: copy first, CTAs second, phone third, QR fourth.
- [x] Smooth the rotating headline so the layout does not visually jump between lines.
- [x] Make chat bubbles replay only when the hero first enters, not every page interaction.
- [x] Add subtle QR scan-line or pulse animation to make the QR funnel concept instantly understandable.
- [x] Add active/focus carousel card states so keyboard users get equivalent feedback to hover users.
- [x] Add drag affordance or momentum cue to the horizontal carousel.
- [x] Add section-level scroll reveals with smaller distances on mobile.
- [x] Improve CTA hover states with press/tap feedback, not just hover lift.
- [x] Add dashboard micro-motion for tree/KPI cards where it reinforces analytics.
- [x] Ensure every looped animation is paused or simplified under reduced motion.

## Build Plan

- [x] Create motion variables in `src/styles/tokens.css`.
- [x] Add a small motion utility layer in `src/styles/motion.css`.
- [x] Refactor hero, carousel, reveal, CTA, and dashboard animations to use motion variables.
- [x] Add QR scan-line/pulse animation with reduced-motion fallback.
- [x] Add keyboard-visible carousel card animation states.
- [x] Tune mobile animation distances and durations.
- [x] Confirm reduced-motion users see static, readable UI with no looped motion.

## Implementation Notes

- Motion tokens live in `src/styles/tokens.css`.
- Motion utilities and orchestration live in `src/styles/motion.css` (imported after `marketing.css`).
- Hero entrance is gated by `useHeroEntrance` (`is-entered`, `phone-float-ready`, `qr-float-ready`).
- Carousel supports drag, arrow keys, and `:focus-visible` card expansion.

## Validation

- [x] `npm run lint` passes.
- [x] `npm test` passes.
- [x] `npm run test:e2e` passes.
- [x] Desktop visual QA confirms motion feels smoother and less jumpy.
- [x] Mobile visual QA confirms no animation causes overflow, jank, or text collision.
- [x] Reduced-motion QA confirms animations are disabled or shortened appropriately.
- [x] Keyboard QA confirms carousel cards and CTA states are visible without hover.

## Codex Validation Notes

- Validated on June 7, 2026.
- `npm run lint`, `npm test`, `npm run test:e2e`, and `npm run build` passed.
- Browser QA confirmed page identity, no console errors, hero motion classes, QR scan animation, carousel button/keyboard scrolling, and no desktop overflow.
- Playwright visual QA confirmed desktop and 375px mobile screenshots, reduced-motion media emulation, no mobile overflow, and mobile nav CTA hidden to prevent header crowding.
- Applied a small responsive fix in `src/styles/marketing.css` to hide `.nav-cta` at the smallest breakpoint.

## Done Criteria

This feature is complete when the marketing site motion feels intentional, accessible, and premium while preserving visual fidelity to `design/rankhackers-io.html`.

**Status:** Validated complete by Codex.
