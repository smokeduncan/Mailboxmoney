# MVP Acceptance Criteria

## Brand And Setup

- [ ] All docs, design references, and app copy use **Rankhackers.io**.
- [ ] Workspace keeps `MailboxMoney` as the folder name unless deliberately changed later.
- [ ] Design reference remains `design/rankhackers-io.html`.

## Funnel And QR

- [ ] Rep can log in.
- [ ] Rep can view, copy, and download their QR/referral link.
- [ ] Prospect can open `/r/[slug]`.
- [ ] QR/referral context attributes prospect activity to the correct rep.
- [ ] Missing rep context falls back to Benjamin Smokovich as default sponsor.

## AI Chat And Conversion

- [ ] Prospect can chat with grounded AI.
- [ ] AI does not invent claims outside approved knowledge.
- [ ] AI routes to product purchase, business signup, booking, or nurture.
- [ ] Conversion records store type, sponsor, amount, volume, and session context when available.

## Dashboard

- [ ] Dashboard shows KPIs for signups, sales volume, sale value, and rank progress.
- [ ] Dashboard tree shows downline hierarchy and per-node metrics.
- [ ] Dashboard includes AI calls, rebuttals, Hermes approvals, recent Hermes actions, and integration health.

## Hermes

- [ ] Hermes can observe, draft, and recommend by default.
- [ ] Hermes writes audit logs for decisions and actions.
- [ ] Hermes requires approval for paid ads, SMS, AI calls, social posting, external platform actions, claims, and bulk outreach.
- [ ] Hermes cannot modify genealogy/tree placement in v1.

## Nas Connector

- [ ] Nas status returns `not_connected` when official credentials are unavailable.
- [ ] Nas connector rejects Zapier, scraping, unofficial endpoints, hidden browser automation, and webhook-only core integration.
- [ ] App remains fully functional without Nas connected.

## Compliance

- [ ] Unsupported income, lifestyle, rank, medical, health, guarantee, and easy-money claims are blocked.
- [ ] Consent is recorded before email, SMS, or voice outreach.
- [ ] Approval history is retained for sensitive actions and campaign assets.
