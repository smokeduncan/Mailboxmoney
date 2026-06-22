# 06 Dashboard Chat

## Objective

Connect the Master Dashboard to the local Hermes gateway so the business owner can ask Hermes for compliant summaries, drafts, recommendations, and project next steps.

## Build Plan

- [x] Add dashboard Hermes chat panel.
- [x] Send authenticated requests through `POST /api/hermes/chat`.
- [x] Stream Hermes response tokens into the chat UI.
- [x] Preserve Hermes session continuity with browser session state.
- [x] Add `New session` reset behavior.
- [x] Surface gateway/model/API errors in the panel.

## Validation

- [x] `/dashboard` login works with rep slug and dashboard access token.
- [x] Hermes gateway health is reachable at `http://127.0.0.1:8642/health`.
- [x] `POST /api/hermes/chat` returns a real Hermes answer with `stream=false`.
- [x] Browser UI sends “summarize what hermes can help with in this project”.
- [x] Browser UI shows `Sending…` while Hermes responds.
- [x] Browser UI renders the completed Hermes answer.
- [x] Reload restores `Session active`.
- [x] `New session` resets status to `New Hermes session`.
- [x] Console had no browser errors or warnings during the final dashboard check.

## Implementation References

- `src/components/dashboard/HermesChatPanel.tsx`
- `src/app/api/hermes/chat/route.ts`
- `src/lib/hermes/client.ts`
- `scripts/hermes-gateway.ps1`
- `scripts/hermes-codex-setup.ps1`

## Validator Notes

- `gpt-5.3-codex` failed through ChatGPT-backed Codex auth with: model not supported.
- `gpt-5.5` was verified locally with Hermes one-shot and is now the configured default.
- Browser text-entry tooling required keypress entry instead of clipboard-backed fill, but the actual dashboard UI completed the request and rendered Hermes output.

## Done Criteria

This feature is complete when Hermes can answer from the dashboard, preserve a session, reset the session, and show actionable errors when the gateway/model is unavailable.
