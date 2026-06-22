import {
  getActionDefinition,
  HERMES_ACTION_CATALOG,
  HERMES_FORBIDDEN_ACTION_KEYS,
  HERMES_SENSITIVE_ACTION_KEYS,
} from "@/lib/hermes/actions";
import type {
  HermesActionKey,
  HermesActionLevel,
  HermesAllowedActions,
  HermesAuthorizationUpdateInput,
  HermesComplianceSettings,
  HermesIntegrationPermissions,
  HermesLimits,
} from "@/lib/hermes/types";
import { HERMES_ACTION_LEVELS } from "@/lib/hermes/types";

const LEVEL_RANK: Record<HermesActionLevel, number> = {
  observe: 0,
  draft: 1,
  recommend: 2,
  execute_with_limits: 3,
  approval_required: 4,
  forbidden: 5,
};

export type HermesValidationError = {
  field: string;
  message: string;
};

function isActionLevel(value: unknown): value is HermesActionLevel {
  return typeof value === "string" && HERMES_ACTION_LEVELS.includes(value as HermesActionLevel);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export function validateAllowedActions(
  current: HermesAllowedActions,
  updates?: Partial<HermesAllowedActions>,
): HermesValidationError[] {
  if (!updates) return [];

  const errors: HermesValidationError[] = [];
  const merged = { ...current, ...updates };

  for (const [key, level] of Object.entries(updates)) {
    if (!HERMES_ACTION_CATALOG.some((item) => item.key === key)) {
      errors.push({ field: `allowedActions.${key}`, message: "Unknown Hermes action key." });
      continue;
    }

    if (!isActionLevel(level)) {
      errors.push({ field: `allowedActions.${key}`, message: "Invalid action level." });
      continue;
    }

    const definition = getActionDefinition(key as HermesActionKey);
    if (!definition) continue;

    if (HERMES_FORBIDDEN_ACTION_KEYS.includes(key as HermesActionKey) && level !== "forbidden") {
      errors.push({
        field: `allowedActions.${key}`,
        message: "Forbidden actions cannot be enabled.",
      });
    }

    if (
      HERMES_SENSITIVE_ACTION_KEYS.includes(key as HermesActionKey) &&
      LEVEL_RANK[level] < LEVEL_RANK.approval_required
    ) {
      errors.push({
        field: `allowedActions.${key}`,
        message: "Sensitive actions cannot be lowered below approval_required.",
      });
    }
  }

  for (const definition of HERMES_ACTION_CATALOG) {
    if (!isActionLevel(merged[definition.key])) {
      errors.push({
        field: `allowedActions.${definition.key}`,
        message: "Missing action level after merge.",
      });
    }
  }

  return errors;
}

export function validateLimits(updates?: Partial<HermesLimits>): HermesValidationError[] {
  if (!updates) return [];

  const errors: HermesValidationError[] = [];
  const fields: Array<keyof HermesLimits> = [
    "maxDailyOutboundMessages",
    "maxDailyAiCalls",
    "maxDailyAdSpendUsd",
    "maxBulkOutreachRecipients",
  ];

  for (const field of fields) {
    const value = updates[field];
    if (value === undefined) continue;
    if (!isNonNegativeInteger(value)) {
      errors.push({ field: `limits.${field}`, message: "Limit must be a non-negative integer." });
    }
  }

  return errors;
}

export function validateComplianceSettings(
  updates?: Partial<HermesComplianceSettings>,
): HermesValidationError[] {
  if (!updates) return [];

  const errors: HermesValidationError[] = [];
  const booleanFields: Array<keyof HermesComplianceSettings> = [
    "requireLeadConsent",
    "blockUnsupportedClaims",
    "blockGenealogyChanges",
    "draftOnlyWhenUncertain",
  ];

  for (const field of booleanFields) {
    const value = updates[field];
    if (value === undefined) continue;
    if (typeof value !== "boolean") {
      errors.push({ field: `complianceSettings.${field}`, message: "Value must be a boolean." });
    }
  }

  return errors;
}

export function validateIntegrationPermissions(
  updates?: Partial<HermesIntegrationPermissions>,
): HermesValidationError[] {
  if (!updates) return [];

  const errors: HermesValidationError[] = [];

  if (updates.nas) {
    if (typeof updates.nas.enabled !== "boolean") {
      errors.push({ field: "integrationPermissions.nas.enabled", message: "Value must be a boolean." });
    }
    if (!isActionLevel(updates.nas.level)) {
      errors.push({ field: "integrationPermissions.nas.level", message: "Invalid action level." });
    }
    if (
      updates.nas.level &&
      LEVEL_RANK[updates.nas.level] > LEVEL_RANK.observe &&
      updates.nas.enabled === false
    ) {
      errors.push({
        field: "integrationPermissions.nas",
        message: "Disabled integrations must stay at observe level.",
      });
    }
  }

  return errors;
}

export function validateAuthorizationUpdate(
  current: {
    allowedActions: HermesAllowedActions;
    limits: HermesLimits;
    complianceSettings: HermesComplianceSettings;
    integrationPermissions: HermesIntegrationPermissions;
  },
  input: HermesAuthorizationUpdateInput,
): HermesValidationError[] {
  return [
    ...validateAllowedActions(current.allowedActions, input.allowedActions),
    ...validateLimits(input.limits),
    ...validateComplianceSettings(input.complianceSettings),
    ...validateIntegrationPermissions(input.integrationPermissions),
  ];
}
