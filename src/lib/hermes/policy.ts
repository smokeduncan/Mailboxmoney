import {
  HERMES_FORBIDDEN_ACTION_KEYS,
  HERMES_SENSITIVE_ACTION_KEYS,
  getActionDefinition,
} from "@/lib/hermes/actions";
import type {
  HermesActionKey,
  HermesActionLevel,
  HermesAuthorizationManifest,
  HermesLimits,
  HermesPolicyDecision,
} from "@/lib/hermes/types";

export type HermesPolicyMode = "observe" | "draft" | "recommend" | "execute";

export type HermesActionContext = {
  mode?: HermesPolicyMode;
  sessionId?: string;
  leadHasConsent?: boolean;
  bulkRecipientCount?: number;
  adSpendUsd?: number;
};

export type HermesDailyUsage = {
  outboundMessages: number;
  aiCalls: number;
  adSpendUsd: number;
  bulkOutreachRecipients: number;
};

export type HermesPolicyEvaluation = {
  actionKey: HermesActionKey;
  level: HermesActionLevel;
  decision: HermesPolicyDecision;
  blockedReason: string | null;
  requiresApproval: boolean;
  complianceNotes: string[];
};

export const HERMES_APPROVAL_REQUIRED_ACTION_KEYS = HERMES_SENSITIVE_ACTION_KEYS;
export { HERMES_FORBIDDEN_ACTION_KEYS };

const LIMIT_TRACKERS: Partial<
  Record<HermesActionKey, { limitKey: keyof HermesLimits; usageKey: keyof HermesDailyUsage }>
> = {
  "sms.send": { limitKey: "maxDailyOutboundMessages", usageKey: "outboundMessages" },
  "call.ai_outbound": { limitKey: "maxDailyAiCalls", usageKey: "aiCalls" },
  "ads.paid_launch": { limitKey: "maxDailyAdSpendUsd", usageKey: "adSpendUsd" },
  "ads.spend_change": { limitKey: "maxDailyAdSpendUsd", usageKey: "adSpendUsd" },
  "outreach.bulk": { limitKey: "maxBulkOutreachRecipients", usageKey: "bulkOutreachRecipients" },
};

export function mapActionLevelToPolicyDecision(level: HermesActionLevel): HermesPolicyDecision {
  if (level === "forbidden") return "blocked";
  if (level === "approval_required") return "approval_required";
  return "allowed";
}

export function isForbiddenAction(actionKey: HermesActionKey): boolean {
  return HERMES_FORBIDDEN_ACTION_KEYS.includes(actionKey);
}

export function isApprovalRequiredAction(actionKey: HermesActionKey): boolean {
  return HERMES_APPROVAL_REQUIRED_ACTION_KEYS.includes(actionKey);
}

export function inferPolicyMode(actionKey: HermesActionKey): HermesPolicyMode {
  if (actionKey.endsWith(".observe")) return "observe";
  if (actionKey.endsWith(".draft")) return "draft";
  if (actionKey.includes(".recommend")) return "recommend";
  return "execute";
}

export function resolveActionLevel(
  manifest: Pick<HermesAuthorizationManifest, "allowedActions" | "isRevoked" | "executionEnabled">,
  actionKey: HermesActionKey,
): HermesActionLevel {
  if (manifest.isRevoked || !manifest.executionEnabled) {
    return "forbidden";
  }

  return manifest.allowedActions[actionKey] ?? "forbidden";
}

function applyComplianceRules(
  manifest: HermesAuthorizationManifest,
  actionKey: HermesActionKey,
  context: HermesActionContext,
): { level: HermesActionLevel; notes: string[]; blockedReason: string | null } {
  const notes: string[] = [];
  const compliance = manifest.complianceSettings;

  if (compliance.blockGenealogyChanges && actionKey === "genealogy.modify_placement") {
    return {
      level: "forbidden",
      notes: ["Genealogy changes are blocked by compliance settings."],
      blockedReason: "Genealogy and team-tree placement cannot be modified by Hermes.",
    };
  }

  if (
    compliance.requireLeadConsent &&
    actionKey === "lead.contact_without_consent" &&
    context.leadHasConsent !== true
  ) {
    return {
      level: "forbidden",
      notes: ["Lead consent is required before contact."],
      blockedReason: "Lead consent is required before Hermes can contact this lead.",
    };
  }

  if (actionKey === "nas.scrape" || actionKey === "nas.unofficial_api") {
    return {
      level: "forbidden",
      notes: ["Nas scraping and unofficial APIs are forbidden."],
      blockedReason: `Action ${actionKey} is forbidden for this owner.`,
    };
  }

  if (actionKey === "platform.external_action" && !manifest.integrationPermissions.nas.enabled) {
    notes.push("Nas integration is not enabled; external platform actions remain approval-gated.");
  }

  if (compliance.blockUnsupportedClaims && actionKey.startsWith("claims.")) {
    notes.push("Unsupported claims are blocked by compliance settings.");
  }

  return { level: resolveActionLevel(manifest, actionKey), notes, blockedReason: null };
}

function applyLimitRules(
  manifest: HermesAuthorizationManifest,
  actionKey: HermesActionKey,
  context: HermesActionContext,
  usage: HermesDailyUsage,
  level: HermesActionLevel,
): { blockedReason: string | null; notes: string[] } {
  if (level === "approval_required" || level === "forbidden") {
    return { blockedReason: null, notes: [] };
  }

  const mode = context.mode ?? inferPolicyMode(actionKey);
  if (mode !== "execute") {
    return { blockedReason: null, notes: [] };
  }

  const tracker = LIMIT_TRACKERS[actionKey];
  if (!tracker) {
    return { blockedReason: null, notes: [] };
  }

  const limit = manifest.limits[tracker.limitKey];
  const currentUsage = usage[tracker.usageKey];
  const notes: string[] = [];

  if (actionKey === "outreach.bulk" && typeof context.bulkRecipientCount === "number") {
    if (context.bulkRecipientCount > limit) {
      return {
        blockedReason: `Bulk outreach exceeds the owner limit of ${limit} recipients.`,
        notes: ["Bulk outreach recipient count exceeds configured limit."],
      };
    }

    if (currentUsage + context.bulkRecipientCount > limit) {
      return {
        blockedReason: `Bulk outreach would exceed the owner daily limit of ${limit} recipients.`,
        notes: ["Bulk outreach recipient count exceeds remaining daily limit."],
      };
    }
  }

  if (actionKey === "ads.spend_change" || actionKey === "ads.paid_launch") {
    const requestedSpend = context.adSpendUsd ?? 0;
    if (requestedSpend > 0 && currentUsage + requestedSpend > limit) {
      return {
        blockedReason: `Ad spend would exceed the owner daily limit of $${limit}.`,
        notes: ["Requested ad spend exceeds configured daily limit."],
      };
    }
  }

  if (limit <= 0) {
    return {
      blockedReason: `Daily limit for ${actionKey} is set to 0.`,
      notes: ["Owner limit is zero for this action type."],
    };
  }

  if (currentUsage >= limit) {
    return {
      blockedReason: `Daily limit reached for ${actionKey} (${limit}).`,
      notes: ["Daily usage limit has been reached."],
    };
  }

  notes.push(`Within daily limit (${currentUsage}/${limit}).`);
  return { blockedReason: null, notes };
}

export function evaluateHermesAction(
  manifest: HermesAuthorizationManifest,
  actionKey: HermesActionKey,
  options: {
    context?: HermesActionContext;
    usage?: HermesDailyUsage;
  } = {},
): HermesPolicyEvaluation {
  const context = options.context ?? {};
  const usage = options.usage ?? {
    outboundMessages: 0,
    aiCalls: 0,
    adSpendUsd: 0,
    bulkOutreachRecipients: 0,
  };

  const compliance = applyComplianceRules(manifest, actionKey, context);
  let level = compliance.level;
  const complianceNotes = [...compliance.notes];
  let blockedReason = compliance.blockedReason;

  if (!blockedReason && manifest.isRevoked) {
    level = "forbidden";
    blockedReason = "Hermes authorization has been revoked by the owner.";
    complianceNotes.push("Owner revocation is active.");
  } else if (!blockedReason && level === "forbidden") {
    blockedReason = `Action ${actionKey} is forbidden for this owner.`;
  }

  if (!blockedReason) {
    const limitResult = applyLimitRules(manifest, actionKey, context, usage, level);
    if (limitResult.blockedReason) {
      level = "forbidden";
      blockedReason = limitResult.blockedReason;
    }
    complianceNotes.push(...limitResult.notes);
  }

  const decision = mapActionLevelToPolicyDecision(level);
  const definition = getActionDefinition(actionKey);

  if (definition?.category === "sensitive" && decision === "allowed") {
    // Sensitive catalog entries must never downgrade below approval_required.
    return {
      actionKey,
      level: "approval_required",
      decision: "approval_required",
      blockedReason: null,
      requiresApproval: true,
      complianceNotes,
    };
  }

  return {
    actionKey,
    level,
    decision,
    blockedReason,
    requiresApproval: decision === "approval_required",
    complianceNotes,
  };
}

/** @deprecated Use evaluateHermesAction */
export function evaluateManifestAction(
  manifest: HermesAuthorizationManifest,
  actionKey: HermesActionKey,
  context?: HermesActionContext,
): Pick<HermesPolicyEvaluation, "level" | "decision" | "blockedReason"> {
  const result = evaluateHermesAction(manifest, actionKey, { context });
  return {
    level: result.level,
    decision: result.decision,
    blockedReason: result.blockedReason,
  };
}
