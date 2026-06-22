import type { CampaignAssetType, CampaignComplianceStatus } from "@prisma/client";

export const CAMPAIGN_ASSET_TYPES = [
  "post",
  "email",
  "sms",
  "ad",
  "script",
  "image",
  "qr",
  "landing_copy",
] as const satisfies readonly CampaignAssetType[];

export const CAMPAIGN_COMPLIANCE_STATUSES = [
  "draft",
  "needs_review",
  "approved",
  "rejected",
  "archived",
] as const satisfies readonly CampaignComplianceStatus[];

export const CAMPAIGN_LIST_SCOPES = ["org", "rep"] as const;
export type CampaignListScope = (typeof CAMPAIGN_LIST_SCOPES)[number];

export function isCampaignAssetType(value: string): value is CampaignAssetType {
  return (CAMPAIGN_ASSET_TYPES as readonly string[]).includes(value);
}

export function isCampaignComplianceStatus(value: string): value is CampaignComplianceStatus {
  return (CAMPAIGN_COMPLIANCE_STATUSES as readonly string[]).includes(value);
}

export function isCampaignListScope(value: string): value is CampaignListScope {
  return (CAMPAIGN_LIST_SCOPES as readonly string[]).includes(value);
}
