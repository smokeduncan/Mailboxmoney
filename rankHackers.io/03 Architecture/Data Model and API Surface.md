# Data Model And API Surface

## Core Models

  `User`
  `RepProfile`
  `FunnelSession`
  `Message`
  `Conversion`
  `KnowledgeDoc`
  `FollowUpJob`
  `Rebuttal`
  `AiCall`

## CRM Intelligence Models

  `LeadProfile`
  `LeadSignal`
  `LeadStageHistory`
  `LeadTask`
  `LeadNote`
  `LeadScore`
  `ConversationSummary`
  `ConversationExtraction`
  `AttributionTouch`

## Compliance Models

  `ComplianceReview`
  `ConsentRecord`
  `CampaignAsset`
  `CampaignApproval`

## Hermes Models

  `HermesAuthorization`
  `HermesAction`
  `HermesApproval`
  `HermesAuditLog`

## Integration Models

  `IntegrationConnection`
  `NasSyncState`
  `ExternalEvent`

## API Surface

| Endpoint | Purpose |
|     |     |
| `POST /api/chat` | Stream grounded AI chat response and classify intent. |
| `POST /api/conversions` | Record purchase, signup, lead, booking, or nurture conversion. |
| `GET /api/qr/[slug]` | Return QR image for rep funnel. |
| `GET /api/dashboard/tree` | Return nested team tree and node metrics. |
| `GET /api/dashboard/kpis` | Return dashboard KPI aggregates. |
| `GET /api/dashboard/calls summary` | Return AI calling rollups. |
| `GET /api/crm/leads` | List leads with stage, intent, score, consent, objections, and next action. |
| `GET /api/crm/leads/[id]` | Return lead detail, timeline, captured fields, tasks, notes, attribution, and consent. |
| `PUT /api/crm/leads/[id]` | Update rep-managed CRM fields without silent AI overwrite. |
| `POST /api/crm/leads/[id]/tasks` | Create follow-up tasks gated by consent state. |
| `POST /api/crm/leads/[id]/notes` | Add rep or AI summary notes to the lead timeline. |
| `POST /api/crm/leads/[id]/consent` | Record email, SMS, or call consent and revocation. |
| `POST /api/crm/leads/[id]/extract` | Refresh structured extraction from recent chat messages. |
| `GET /api/crm/pipeline` | Return stage counts and pipeline rollups. |
| `GET /api/crm/next-actions` | Return consent-aware recommended rep actions. |
| `GET/POST /api/rebuttals` | List or manage rebuttal scripts. |
| `POST /api/rebuttals/match` | Match objection text to approved rebuttal. |
| `GET/POST /api/calls` | List or schedule AI calls. |
| `POST /api/webhooks/twilio/voice` | Receive Twilio voice callbacks. |
| `GET/PUT /api/hermes/authorization` | Manage Hermes owner permissions. |
| `POST /api/hermes/actions` | Submit Hermes action through policy engine. |
| `GET /api/hermes/approvals` | List pending sensitive actions. |
| `POST /api/hermes/approvals/[id]/approve` | Approve pending action. |
| `POST /api/hermes/approvals/[id]/reject` | Reject pending action. |
| `GET /api/hermes/audit` | List Hermes audit events. |
| `GET /api/integrations/nas/health` | Report Nas connector status. |
| `POST /api/integrations/nas/connect` | Store official Nas credentials if available. |
