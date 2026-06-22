export type HermesActionLevel =
  | "observe"
  | "draft"
  | "recommend"
  | "execute_with_limits"
  | "approval_required"
  | "forbidden";

export type HermesPolicyDecision = "allowed" | "approval_required" | "blocked";

export type HermesActionKey =
  | "crm.observe"
  | "analytics.observe"
  | "funnel.observe"
  | "team.observe"
  | "content.draft"
  | "email.draft"
  | "email.send"
  | "sms.draft"
  | "followup.draft"
  | "rebuttal.draft"
  | "crm.recommend_next_action"
  | "campaign.recommend"
  | "team.recommend"
  | "crm.update_stage"
  | "qr.create_asset"
  | "ads.paid_launch"
  | "ads.spend_change"
  | "sms.send"
  | "call.ai_outbound"
  | "social.public_post"
  | "platform.external_action"
  | "claims.income"
  | "claims.product_performance"
  | "claims.lifestyle_health"
  | "outreach.bulk"
  | "genealogy.modify_placement"
  | "lead.contact_without_consent"
  | "nas.scrape"
  | "nas.unofficial_api";

export type HermesAllowedActions = Record<HermesActionKey, HermesActionLevel>;

export type HermesLimits = {
  maxDailyOutboundMessages: number;
  maxDailyAiCalls: number;
  maxDailyAdSpendUsd: number;
  maxBulkOutreachRecipients: number;
};

export type HermesComplianceSettings = {
  requireLeadConsent: boolean;
  blockUnsupportedClaims: boolean;
  blockGenealogyChanges: boolean;
  draftOnlyWhenUncertain: boolean;
};

export type HermesIntegrationPermission = {
  enabled: boolean;
  level: HermesActionLevel;
};

export type HermesIntegrationPermissions = {
  nas: HermesIntegrationPermission;
};

export type HermesAuthorizationManifest = {
  id: string;
  ownerUserId: string;
  ownerName: string;
  allowedActions: HermesAllowedActions;
  limits: HermesLimits;
  complianceSettings: HermesComplianceSettings;
  integrationPermissions: HermesIntegrationPermissions;
  revokedAt: string | null;
  revokedBy: string | null;
  revocationReason: string | null;
  isRevoked: boolean;
  executionEnabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type HermesAuthorizationUpdateInput = {
  allowedActions?: Partial<HermesAllowedActions>;
  limits?: Partial<HermesLimits>;
  complianceSettings?: Partial<HermesComplianceSettings>;
  integrationPermissions?: Partial<HermesIntegrationPermissions>;
  revoked?: boolean;
  revocationReason?: string;
};

export const HERMES_ACTION_LEVELS: HermesActionLevel[] = [
  "observe",
  "draft",
  "recommend",
  "execute_with_limits",
  "approval_required",
  "forbidden",
];
