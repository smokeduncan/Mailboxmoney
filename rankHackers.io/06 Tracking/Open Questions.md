# Open Questions

## Product

- [ ] What product or MLM company will the first pilot support?
- [ ] What checkout link should `PRODUCT_CHECKOUT_URL` use for MVP?
- [ ] What exact signup flow should business prospects enter after chat?
- [ ] Should booking use Calendly, built-in scheduling, or another calendar tool?

## Compliance

- [ ] Who approves product claims and opportunity claims?
- [ ] What disclaimers are required by the company or legal reviewer?
- [ ] What claims are explicitly allowed for the first product?
- [ ] What claims are explicitly forbidden?

## Hermes

- [ ] Which low-risk actions can Hermes execute without approval after v1?
- [ ] Who can approve Hermes actions: rep, leader, business owner, or admin?
- [ ] What daily limits should apply to email, SMS, and follow-up tasks?

## Integrations

- [ ] Does Nas.com/Nas.io offer official partner API access for this use case?
- [ ] Which integrations matter before Nas: payments, CRM, calendar, SMS, email?
- [ ] Which ad platforms matter first: Meta, TikTok, Google, YouTube?

## Build

- [ ] Should auth use Clerk, NextAuth, Supabase Auth, or custom credentials for v1?
- [ ] Should deployment target Vercel, Netlify, Cloudflare, or another host?
- [ ] Should Postgres be Supabase, Neon, Railway, or self-hosted for pilot?
- [x] Should local development require Docker Desktop, or should `.env` be adjusted to use the existing local Postgres credentials/port? Decision: use project-local Postgres on port `5434`; Docker remains optional.
