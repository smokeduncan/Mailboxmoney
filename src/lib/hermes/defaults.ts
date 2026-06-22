import { HERMES_ACTION_CATALOG } from "@/lib/hermes/actions";
import type {
  HermesAllowedActions,
  HermesComplianceSettings,
  HermesIntegrationPermissions,
  HermesLimits,
} from "@/lib/hermes/types";

export function buildDefaultAllowedActions(): HermesAllowedActions {
  const actions = {} as HermesAllowedActions;

  for (const definition of HERMES_ACTION_CATALOG) {
    actions[definition.key] = definition.defaultLevel;
  }

  return actions;
}

export function buildDefaultLimits(): HermesLimits {
  return {
    maxDailyOutboundMessages: 0,
    maxDailyAiCalls: 0,
    maxDailyAdSpendUsd: 0,
    maxBulkOutreachRecipients: 0,
  };
}

export function buildDefaultComplianceSettings(): HermesComplianceSettings {
  return {
    requireLeadConsent: true,
    blockUnsupportedClaims: true,
    blockGenealogyChanges: true,
    draftOnlyWhenUncertain: true,
  };
}

export function buildDefaultIntegrationPermissions(): HermesIntegrationPermissions {
  return {
    nas: {
      enabled: false,
      level: "observe",
    },
  };
}

export function buildDefaultManifestPayload() {
  return {
    allowedActions: buildDefaultAllowedActions(),
    limits: buildDefaultLimits(),
    complianceSettings: buildDefaultComplianceSettings(),
    integrationPermissions: buildDefaultIntegrationPermissions(),
  };
}
