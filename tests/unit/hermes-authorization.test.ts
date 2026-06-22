import { describe, expect, it } from "vitest";
import {
  HERMES_FORBIDDEN_ACTION_KEYS,
  HERMES_SENSITIVE_ACTION_KEYS,
} from "@/lib/hermes/actions";
import {
  buildDefaultAllowedActions,
  buildDefaultComplianceSettings,
  buildDefaultLimits,
} from "@/lib/hermes/defaults";
import { evaluateManifestAction, mapActionLevelToPolicyDecision } from "@/lib/hermes/policy";
import { validateAllowedActions, validateAuthorizationUpdate } from "@/lib/hermes/validate";
import type { HermesAuthorizationManifest } from "@/lib/hermes/types";

function buildManifest(overrides: Partial<HermesAuthorizationManifest> = {}): HermesAuthorizationManifest {
  return {
    id: "manifest-1",
    ownerUserId: "owner-1",
    ownerName: "Benjamin Smokovich",
    allowedActions: buildDefaultAllowedActions(),
    limits: buildDefaultLimits(),
    complianceSettings: buildDefaultComplianceSettings(),
    integrationPermissions: { nas: { enabled: false, level: "observe" } },
    revokedAt: null,
    revokedBy: null,
    revocationReason: null,
    isRevoked: false,
    executionEnabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("Hermes default manifest", () => {
  it("defaults safe actions to observe, draft, or recommend", () => {
    const actions = buildDefaultAllowedActions();

    expect(actions["crm.observe"]).toBe("observe");
    expect(actions["content.draft"]).toBe("draft");
    expect(actions["crm.recommend_next_action"]).toBe("recommend");
  });

  it("defaults sensitive actions to approval_required", () => {
    const actions = buildDefaultAllowedActions();

    for (const key of HERMES_SENSITIVE_ACTION_KEYS) {
      expect(actions[key]).toBe("approval_required");
    }
  });

  it("defaults forbidden actions to forbidden", () => {
    const actions = buildDefaultAllowedActions();

    for (const key of HERMES_FORBIDDEN_ACTION_KEYS) {
      expect(actions[key]).toBe("forbidden");
    }
  });

  it("defaults execution limits to zero", () => {
    expect(buildDefaultLimits()).toEqual({
      maxDailyOutboundMessages: 0,
      maxDailyAiCalls: 0,
      maxDailyAdSpendUsd: 0,
      maxBulkOutreachRecipients: 0,
    });
  });
});

describe("Hermes manifest validation", () => {
  it("rejects lowering sensitive actions below approval_required", () => {
    const current = buildDefaultAllowedActions();
    const errors = validateAllowedActions(current, { "sms.send": "draft" });

    expect(errors.some((error) => error.field === "allowedActions.sms.send")).toBe(true);
  });

  it("rejects enabling forbidden actions", () => {
    const current = buildDefaultAllowedActions();
    const errors = validateAllowedActions(current, { "genealogy.modify_placement": "observe" });

    expect(errors.length).toBeGreaterThan(0);
  });

  it("rejects invalid limit values", () => {
    const manifest = buildManifest();
    const errors = validateAuthorizationUpdate(
      {
        allowedActions: manifest.allowedActions,
        limits: manifest.limits,
        complianceSettings: manifest.complianceSettings,
        integrationPermissions: manifest.integrationPermissions,
      },
      { limits: { maxDailyAiCalls: -1 } },
    );

    expect(errors.some((error) => error.field === "limits.maxDailyAiCalls")).toBe(true);
  });
});

describe("Hermes policy mapping", () => {
  it("maps approval_required actions to approval_required decisions", () => {
    expect(mapActionLevelToPolicyDecision("approval_required")).toBe("approval_required");
    expect(mapActionLevelToPolicyDecision("forbidden")).toBe("blocked");
    expect(mapActionLevelToPolicyDecision("recommend")).toBe("allowed");
  });

  it("blocks all actions when manifest is revoked", () => {
    const manifest = buildManifest({
      isRevoked: true,
      executionEnabled: false,
      revokedAt: new Date().toISOString(),
      revocationReason: "Owner revoked Hermes.",
    });

    const result = evaluateManifestAction(manifest, "crm.observe");
    expect(result.level).toBe("forbidden");
    expect(result.decision).toBe("blocked");
    expect(result.blockedReason).toMatch(/revoked/i);
  });

  it("returns approval_required for SMS send by default", () => {
    const manifest = buildManifest();
    const result = evaluateManifestAction(manifest, "sms.send");

    expect(result.level).toBe("approval_required");
    expect(result.decision).toBe("approval_required");
  });
});
