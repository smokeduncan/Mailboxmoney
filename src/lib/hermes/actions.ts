import type { HermesActionKey, HermesActionLevel } from "@/lib/hermes/types";

export type HermesActionDefinition = {
  key: HermesActionKey;
  label: string;
  category: "observe" | "draft" | "recommend" | "execute" | "sensitive" | "forbidden";
  defaultLevel: HermesActionLevel;
  locked: boolean;
  description: string;
};

export const HERMES_ACTION_CATALOG: HermesActionDefinition[] = [
  {
    key: "crm.observe",
    label: "CRM observe",
    category: "observe",
    defaultLevel: "observe",
    locked: false,
    description: "Read lead profiles, pipeline, and CRM intelligence.",
  },
  {
    key: "analytics.observe",
    label: "Analytics observe",
    category: "observe",
    defaultLevel: "observe",
    locked: false,
    description: "Read KPIs, conversions, and dashboard metrics.",
  },
  {
    key: "funnel.observe",
    label: "Funnel observe",
    category: "observe",
    defaultLevel: "observe",
    locked: false,
    description: "Read funnel sessions and chat transcripts.",
  },
  {
    key: "team.observe",
    label: "Team observe",
    category: "observe",
    defaultLevel: "observe",
    locked: false,
    description: "Read team tree and downline activity.",
  },
  {
    key: "content.draft",
    label: "Content draft",
    category: "draft",
    defaultLevel: "draft",
    locked: false,
    description: "Draft posts, copy, and funnel assets without publishing.",
  },
  {
    key: "email.draft",
    label: "Email draft",
    category: "draft",
    defaultLevel: "draft",
    locked: false,
    description: "Draft email follow-ups without sending.",
  },
  {
    key: "email.send",
    label: "Email send",
    category: "execute",
    defaultLevel: "execute_with_limits",
    locked: false,
    description: "Send email follow-ups to consented leads.",
  },
  {
    key: "sms.draft",
    label: "SMS draft",
    category: "draft",
    defaultLevel: "draft",
    locked: false,
    description: "Draft SMS messages without sending.",
  },
  {
    key: "followup.draft",
    label: "Follow-up draft",
    category: "draft",
    defaultLevel: "draft",
    locked: false,
    description: "Draft follow-up plans and sequences.",
  },
  {
    key: "rebuttal.draft",
    label: "Rebuttal draft",
    category: "draft",
    defaultLevel: "draft",
    locked: false,
    description: "Draft compliant rebuttal responses.",
  },
  {
    key: "crm.recommend_next_action",
    label: "CRM recommend",
    category: "recommend",
    defaultLevel: "recommend",
    locked: false,
    description: "Recommend next-best actions for leads.",
  },
  {
    key: "campaign.recommend",
    label: "Campaign recommend",
    category: "recommend",
    defaultLevel: "recommend",
    locked: false,
    description: "Recommend campaign and ad ideas without launching.",
  },
  {
    key: "team.recommend",
    label: "Team recommend",
    category: "recommend",
    defaultLevel: "recommend",
    locked: false,
    description: "Recommend coaching actions for the team.",
  },
  {
    key: "crm.update_stage",
    label: "CRM stage update",
    category: "execute",
    defaultLevel: "approval_required",
    locked: false,
    description: "Update lead pipeline stages on behalf of the owner.",
  },
  {
    key: "qr.create_asset",
    label: "QR asset create",
    category: "execute",
    defaultLevel: "approval_required",
    locked: false,
    description: "Create or update QR/funnel assets.",
  },
  {
    key: "ads.paid_launch",
    label: "Paid ad launch",
    category: "sensitive",
    defaultLevel: "approval_required",
    locked: true,
    description: "Launch paid advertising campaigns.",
  },
  {
    key: "ads.spend_change",
    label: "Ad spend change",
    category: "sensitive",
    defaultLevel: "approval_required",
    locked: true,
    description: "Change paid ad budgets or spend limits.",
  },
  {
    key: "sms.send",
    label: "SMS send",
    category: "sensitive",
    defaultLevel: "approval_required",
    locked: true,
    description: "Send SMS marketing or outreach.",
  },
  {
    key: "call.ai_outbound",
    label: "AI voice call",
    category: "sensitive",
    defaultLevel: "approval_required",
    locked: true,
    description: "Place AI-assisted outbound voice calls.",
  },
  {
    key: "social.public_post",
    label: "Social public post",
    category: "sensitive",
    defaultLevel: "approval_required",
    locked: true,
    description: "Publish public social media posts.",
  },
  {
    key: "platform.external_action",
    label: "External platform action",
    category: "sensitive",
    defaultLevel: "approval_required",
    locked: true,
    description: "Act on external platforms (Nas, ads, etc.).",
  },
  {
    key: "claims.income",
    label: "Income claims",
    category: "sensitive",
    defaultLevel: "approval_required",
    locked: true,
    description: "Make income, rank, or earnings claims.",
  },
  {
    key: "claims.product_performance",
    label: "Product performance claims",
    category: "sensitive",
    defaultLevel: "approval_required",
    locked: true,
    description: "Make product performance or guarantee claims.",
  },
  {
    key: "claims.lifestyle_health",
    label: "Lifestyle/health claims",
    category: "sensitive",
    defaultLevel: "approval_required",
    locked: true,
    description: "Make lifestyle, health, or medical claims.",
  },
  {
    key: "outreach.bulk",
    label: "Bulk outreach",
    category: "sensitive",
    defaultLevel: "approval_required",
    locked: true,
    description: "Send bulk outreach to multiple leads.",
  },
  {
    key: "genealogy.modify_placement",
    label: "Genealogy modify",
    category: "forbidden",
    defaultLevel: "forbidden",
    locked: true,
    description: "Modify genealogy or team-tree placement.",
  },
  {
    key: "lead.contact_without_consent",
    label: "Contact without consent",
    category: "forbidden",
    defaultLevel: "forbidden",
    locked: true,
    description: "Contact leads without recorded consent.",
  },
  {
    key: "nas.scrape",
    label: "Nas scrape",
    category: "forbidden",
    defaultLevel: "forbidden",
    locked: true,
    description: "Scrape Nas.com or Nas.io.",
  },
  {
    key: "nas.unofficial_api",
    label: "Nas unofficial API",
    category: "forbidden",
    defaultLevel: "forbidden",
    locked: true,
    description: "Use unofficial Nas endpoints or hidden automation.",
  },
];

export const HERMES_ACTION_KEYS = HERMES_ACTION_CATALOG.map((item) => item.key);

export const HERMES_SENSITIVE_ACTION_KEYS = HERMES_ACTION_CATALOG.filter(
  (item) => item.category === "sensitive",
).map((item) => item.key);

export const HERMES_FORBIDDEN_ACTION_KEYS = HERMES_ACTION_CATALOG.filter(
  (item) => item.category === "forbidden",
).map((item) => item.key);

export function getActionDefinition(key: HermesActionKey): HermesActionDefinition | undefined {
  return HERMES_ACTION_CATALOG.find((item) => item.key === key);
}

export function isHermesActionKey(value: string): value is HermesActionKey {
  return (HERMES_ACTION_KEYS as string[]).includes(value);
}
