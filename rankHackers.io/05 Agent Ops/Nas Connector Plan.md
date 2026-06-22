# Nas Connector Plan

## Mission

Integrate Nas.com/Nas.io only as an optional official connector. Rankhackers.io must remain fully functional when Nas is not connected.

## Core Rule

No Zapier, no webhook-only core integration, no scraping, no hidden browser automation, and no unofficial endpoints.

## Source Of Truth

Rankhackers.io owns:

- Referrals
- QR links
- Sponsor attribution
- CRM
- Compliance
- Team tree
- Hermes permissions
- Audit logs

## Connector Interface

- `getHealth()`
- `createReferralDestination(repId)`
- `getOrders(since)`
- `getMembers(since)`
- `syncLead(lead)`

## Default Behavior

`NasConnector` returns `not_connected` unless official/partner API credentials are configured.

## Environment Variables

```text
NAS_API_BASE_URL=""
NAS_CLIENT_ID=""
NAS_CLIENT_SECRET=""
NAS_PARTNER_API_ENABLED="false"
```

## Acceptance Criteria

- [ ] Health endpoint returns `not_connected` with no official credentials.
- [ ] App does not fail when Nas is disconnected.
- [ ] Connector rejects Zapier/webhook-only/unofficial configuration.
- [ ] Dashboard shows Nas integration health.
- [ ] Contract tests cover every supported connector method.

## Related Notes

- [[Product Requirements]]
- [[System Architecture]]
- [[Build Plan]]
- [[Risk Register]]
