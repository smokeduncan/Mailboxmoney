import { describe, expect, it } from "vitest";
import {
  CAMPAIGN_ASSET_TYPES,
  CAMPAIGN_COMPLIANCE_STATUSES,
  isCampaignAssetType,
  isCampaignComplianceStatus,
  isCampaignListScope,
} from "@/lib/campaign/types";

describe("campaign asset types", () => {
  it("accepts supported asset types", () => {
    for (const type of CAMPAIGN_ASSET_TYPES) {
      expect(isCampaignAssetType(type)).toBe(true);
    }
    expect(isCampaignAssetType("newsletter")).toBe(false);
  });

  it("accepts supported compliance statuses", () => {
    for (const status of CAMPAIGN_COMPLIANCE_STATUSES) {
      expect(isCampaignComplianceStatus(status)).toBe(true);
    }
    expect(isCampaignComplianceStatus("published")).toBe(false);
  });

  it("accepts list scopes", () => {
    expect(isCampaignListScope("org")).toBe(true);
    expect(isCampaignListScope("rep")).toBe(true);
    expect(isCampaignListScope("team")).toBe(false);
  });
});
