import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getActionDefinition } from "@/lib/hermes/actions";
import type { HermesPolicyEvaluation } from "@/lib/hermes/policy";
import type { HermesActionKey } from "@/lib/hermes/types";

export const HERMES_AUDIT_EVENT_TYPES = [
  "policy.decision",
  "action.submitted",
  "action.executed",
  "action.blocked",
  "approval.created",
  "approval.approved",
  "approval.rejected",
  "approval.blocked_by_policy",
  "authorization.revoked",
  "authorization.restored",
  "chat.user_message",
  "chat.assistant_message",
  "chat.error",
  "chat.approval_requested",
  "outbound.email.drafted",
  "outbound.email.sent",
  "outbound.sms.drafted",
  "outbound.sms.queued",
  "outbound.sms.approved",
  "outbound.sms.sent",
  "outbound.sms.rejected",
  "outbound.message.failed",
  "ai.call.drafted",
  "ai.call.queued",
  "ai.call.approved",
  "ai.call.rejected",
  "ai.call.failed",
  "ai.call.started",
  "ai.call.completed",
  "ai.call.cancelled",
  "ai.call.outcome_recorded",
] as const;

export type HermesAuditEventType = (typeof HERMES_AUDIT_EVENT_TYPES)[number];

export type HermesAuditLogRecord = {
  id: string;
  ownerUserId: string;
  actor: string | null;
  actionId: string | null;
  eventType: HermesAuditEventType;
  detail: Record<string, unknown>;
  createdAt: string;
};

export type HermesAuditWriteInput = {
  ownerUserId: string;
  actor?: string | null;
  actionId?: string | null;
  eventType: HermesAuditEventType;
  detail?: Record<string, unknown>;
};

const REDACTED = "[REDACTED]";
const MAX_STRING_LENGTH = 500;
const MAX_DETAIL_JSON_BYTES = 8000;

const SENSITIVE_KEY_PATTERN =
  /(?:api[_-]?key|access[_-]?token|authorization|bearer|cookie|credential|secret|password|openai|dashboard[_-]?access)/i;

const SENSITIVE_VALUE_PATTERNS = [
  /^sk-[a-zA-Z0-9_-]{8,}$/,
  /^Bearer\s+.+/i,
  /^no0d[A-Za-z0-9]{20,}$/,
];

const CHAT_TEXT_KEYS = new Set([
  "message",
  "messageSummary",
  "summary",
  "output",
  "draftText",
  "assistantMessage",
  "userMessage",
  "error",
  "failureReason",
  "blockedReason",
  "rejectionReason",
  "revocationReason",
]);

export function isHermesAuditEventType(value: string): value is HermesAuditEventType {
  return (HERMES_AUDIT_EVENT_TYPES as readonly string[]).includes(value);
}

function truncateString(value: string, maxLength = MAX_STRING_LENGTH): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1)}…`;
}

function shouldRedactKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERN.test(key);
}

function shouldRedactValue(value: string): boolean {
  return SENSITIVE_VALUE_PATTERNS.some((pattern) => pattern.test(value));
}

function sanitizeAuditValue(key: string, value: unknown, depth: number): unknown {
  if (depth > 8) return "[TRUNCATED]";

  if (typeof value === "string") {
    if (shouldRedactKey(key) || shouldRedactValue(value)) {
      return REDACTED;
    }

    const maxLength = CHAT_TEXT_KEYS.has(key) ? MAX_STRING_LENGTH : MAX_STRING_LENGTH;
    return truncateString(value, maxLength);
  }

  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item, index) => sanitizeAuditValue(String(index), item, depth + 1));
  }

  if (value && typeof value === "object") {
    return sanitizeAuditObject(value as Record<string, unknown>, depth + 1);
  }

  return value;
}

export function sanitizeAuditObject(input: Record<string, unknown>, depth = 0): Record<string, unknown> {
  const output: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(input)) {
    if (shouldRedactKey(key)) {
      output[key] = REDACTED;
      continue;
    }

    output[key] = sanitizeAuditValue(key, value, depth);
  }

  return output;
}

export function redactAuditDetail(detail: unknown): Record<string, unknown> {
  if (!detail || typeof detail !== "object" || Array.isArray(detail)) {
    return {};
  }

  return sanitizeAuditObject(detail as Record<string, unknown>);
}

function enforceDetailSizeLimit(detail: Record<string, unknown>): Record<string, unknown> {
  let serialized = JSON.stringify(detail);

  if (serialized.length <= MAX_DETAIL_JSON_BYTES) {
    return detail;
  }

  const trimmed: Record<string, unknown> = { ...detail, _truncated: true };

  for (const key of Object.keys(trimmed)) {
    if (key === "_truncated") continue;

    const value = trimmed[key];
    if (typeof value === "string" && value.length > 200) {
      trimmed[key] = truncateString(value, 200);
    }
  }

  serialized = JSON.stringify(trimmed);
  if (serialized.length <= MAX_DETAIL_JSON_BYTES) {
    return trimmed;
  }

  return {
    _truncated: true,
    ownerUserId: detail.ownerUserId ?? null,
    repSlug: detail.repSlug ?? null,
    actionKey: detail.actionKey ?? null,
    decision: detail.decision ?? null,
    eventType: detail.eventType ?? null,
    summary: typeof detail.summary === "string" ? truncateString(detail.summary, 120) : null,
  };
}

export function deriveRiskLevel(evaluation: Pick<HermesPolicyEvaluation, "actionKey" | "decision" | "level">): string {
  if (evaluation.decision === "blocked") return "blocked";

  const definition = getActionDefinition(evaluation.actionKey);
  if (definition?.category === "forbidden") return "blocked";
  if (evaluation.decision === "approval_required" || definition?.category === "sensitive") {
    return "high";
  }
  if (definition?.category === "execute") return "medium";
  return "low";
}

export function buildHermesAuditDetail(input: {
  ownerUserId: string;
  repSlug?: string;
  actionKey?: HermesActionKey | string;
  actionId?: string | null;
  actor?: string | null;
  decision?: string | null;
  evaluation?: HermesPolicyEvaluation;
  summary?: string | null;
  targetId?: string | null;
  actionStatus?: string | null;
  sessionId?: string | null;
  runId?: string | null;
  provider?: string | null;
  model?: string | null;
  rejectionReason?: string | null;
  decidedBy?: string | null;
  complianceNotes?: string[];
  extra?: Record<string, unknown>;
}): Record<string, unknown> {
  const evaluation = input.evaluation;
  const detail: Record<string, unknown> = {
    ownerUserId: input.ownerUserId,
    repSlug: input.repSlug ?? null,
    actionKey: input.actionKey ?? evaluation?.actionKey ?? null,
    actionId: input.actionId ?? null,
    actor: input.actor ?? null,
    decision: input.decision ?? evaluation?.decision ?? null,
    level: evaluation?.level ?? null,
    riskLevel: evaluation ? deriveRiskLevel(evaluation) : null,
    summary: input.summary ?? null,
    targetId: input.targetId ?? null,
    actionStatus: input.actionStatus ?? null,
    sessionId: input.sessionId ?? null,
    runId: input.runId ?? null,
    provider: input.provider ?? null,
    model: input.model ?? null,
    blockedReason: evaluation?.blockedReason ?? null,
    requiresApproval: evaluation?.requiresApproval ?? null,
    complianceNotes: input.complianceNotes ?? evaluation?.complianceNotes ?? [],
    rejectionReason: input.rejectionReason ?? null,
    decidedBy: input.decidedBy ?? null,
    ...input.extra,
  };

  return enforceDetailSizeLimit(redactAuditDetail(detail));
}

export async function writeHermesAuditLog(input: HermesAuditWriteInput): Promise<HermesAuditLogRecord> {
  if (!isHermesAuditEventType(input.eventType)) {
    throw new Error(`Unknown Hermes audit event type: ${input.eventType}`);
  }

  const detail = enforceDetailSizeLimit(
    redactAuditDetail({
      ownerUserId: input.ownerUserId,
      actor: input.actor ?? null,
      actionId: input.actionId ?? null,
      ...(input.detail ?? {}),
    }),
  );

  const row = await prisma.hermesAuditLog.create({
    data: {
      ownerUserId: input.ownerUserId,
      actor: input.actor ?? null,
      actionId: input.actionId ?? null,
      eventType: input.eventType,
      detail: detail as Prisma.InputJsonValue,
    },
  });

  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    actor: row.actor,
    actionId: row.actionId,
    eventType: row.eventType as HermesAuditEventType,
    detail:
      row.detail && typeof row.detail === "object" && !Array.isArray(row.detail)
        ? (row.detail as Record<string, unknown>)
        : detail,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function logHermesPolicyDecision(input: {
  ownerUserId: string;
  actor?: string | null;
  repSlug: string;
  actionKey: HermesActionKey;
  evaluation: HermesPolicyEvaluation;
  actionId?: string | null;
  summary?: string | null;
  targetId?: string | null;
}): Promise<void> {
  await writeHermesAuditLog({
    ownerUserId: input.ownerUserId,
    actor: input.actor ?? null,
    actionId: input.actionId ?? null,
    eventType: "policy.decision",
    detail: buildHermesAuditDetail({
      ownerUserId: input.ownerUserId,
      repSlug: input.repSlug,
      actionKey: input.actionKey,
      actionId: input.actionId ?? null,
      actor: input.actor ?? null,
      evaluation: input.evaluation,
      summary: input.summary ?? null,
      targetId: input.targetId ?? null,
    }),
  });
}

export async function logHermesActionSubmissionEvents(input: {
  ownerUserId: string;
  actor: string;
  repSlug: string;
  actionId: string;
  actionKey: HermesActionKey;
  evaluation: HermesPolicyEvaluation;
  summary?: string | null;
  targetId?: string | null;
}): Promise<void> {
  const base = {
    ownerUserId: input.ownerUserId,
    actor: input.actor,
    repSlug: input.repSlug,
    actionKey: input.actionKey,
    actionId: input.actionId,
    evaluation: input.evaluation,
    summary: input.summary ?? null,
    targetId: input.targetId ?? null,
  };

  await logHermesPolicyDecision(base);

  await writeHermesAuditLog({
    ownerUserId: input.ownerUserId,
    actor: input.actor,
    actionId: input.actionId,
    eventType: "action.submitted",
    detail: buildHermesAuditDetail({
      ...base,
      actionStatus: "submitted",
    }),
  });

  if (input.evaluation.decision === "allowed") {
    await writeHermesAuditLog({
      ownerUserId: input.ownerUserId,
      actor: input.actor,
      actionId: input.actionId,
      eventType: "action.executed",
      detail: buildHermesAuditDetail({
        ...base,
        actionStatus: "executed",
      }),
    });
    return;
  }

  if (input.evaluation.decision === "approval_required") {
    await writeHermesAuditLog({
      ownerUserId: input.ownerUserId,
      actor: input.actor,
      actionId: input.actionId,
      eventType: "approval.created",
      detail: buildHermesAuditDetail({
        ...base,
        actionStatus: "approval_required",
      }),
    });
    return;
  }

  await writeHermesAuditLog({
    ownerUserId: input.ownerUserId,
    actor: input.actor,
    actionId: input.actionId,
    eventType: "action.blocked",
    detail: buildHermesAuditDetail({
      ...base,
      actionStatus: "blocked",
    }),
  });
}

export async function logHermesApprovalApproved(input: {
  ownerUserId: string;
  actor: string;
  repSlug: string;
  actionId: string;
  actionKey: HermesActionKey;
  actionStatus: string;
  summary?: string | null;
}): Promise<void> {
  await writeHermesAuditLog({
    ownerUserId: input.ownerUserId,
    actor: input.actor,
    actionId: input.actionId,
    eventType: "approval.approved",
    detail: buildHermesAuditDetail({
      ownerUserId: input.ownerUserId,
      repSlug: input.repSlug,
      actionKey: input.actionKey,
      actionId: input.actionId,
      actor: input.actor,
      decidedBy: input.actor,
      actionStatus: input.actionStatus,
      summary: input.summary ?? null,
    }),
  });
}

export async function logHermesApprovalRejected(input: {
  ownerUserId: string;
  actor: string;
  repSlug: string;
  actionId: string;
  actionKey: HermesActionKey;
  actionStatus: string;
  rejectionReason: string;
  summary?: string | null;
}): Promise<void> {
  await writeHermesAuditLog({
    ownerUserId: input.ownerUserId,
    actor: input.actor,
    actionId: input.actionId,
    eventType: "approval.rejected",
    detail: buildHermesAuditDetail({
      ownerUserId: input.ownerUserId,
      repSlug: input.repSlug,
      actionKey: input.actionKey,
      actionId: input.actionId,
      actor: input.actor,
      decidedBy: input.actor,
      actionStatus: input.actionStatus,
      rejectionReason: input.rejectionReason,
      summary: input.summary ?? null,
    }),
  });
}

export async function logHermesApprovalBlockedByPolicy(input: {
  ownerUserId: string;
  actor: string;
  repSlug: string;
  actionId: string;
  actionKey: HermesActionKey;
  evaluation: HermesPolicyEvaluation;
  summary?: string | null;
}): Promise<void> {
  await writeHermesAuditLog({
    ownerUserId: input.ownerUserId,
    actor: input.actor,
    actionId: input.actionId,
    eventType: "approval.blocked_by_policy",
    detail: buildHermesAuditDetail({
      ownerUserId: input.ownerUserId,
      repSlug: input.repSlug,
      actionKey: input.actionKey,
      actionId: input.actionId,
      actor: input.actor,
      evaluation: input.evaluation,
      actionStatus: "failed",
      summary: input.summary ?? null,
    }),
  });
}

export async function logHermesAuthorizationChange(input: {
  ownerUserId: string;
  actor: string;
  repSlug: string;
  eventType: "authorization.revoked" | "authorization.restored";
  revocationReason?: string | null;
}): Promise<void> {
  await writeHermesAuditLog({
    ownerUserId: input.ownerUserId,
    actor: input.actor,
    actionId: null,
    eventType: input.eventType,
    detail: buildHermesAuditDetail({
      ownerUserId: input.ownerUserId,
      repSlug: input.repSlug,
      actor: input.actor,
      extra: {
        revocationReason: input.revocationReason ?? null,
      },
    }),
  });
}

export async function logHermesChatEvent(input: {
  ownerUserId: string;
  actor: string;
  repSlug: string;
  eventType: Extract<
    HermesAuditEventType,
    "chat.user_message" | "chat.assistant_message" | "chat.error" | "chat.approval_requested"
  >;
  sessionId: string;
  runId?: string | null;
  messageSummary?: string | null;
  provider?: string | null;
  model?: string | null;
  errorSummary?: string | null;
  approvalSummary?: string | null;
}): Promise<void> {
  await writeHermesAuditLog({
    ownerUserId: input.ownerUserId,
    actor: input.actor,
    actionId: null,
    eventType: input.eventType,
    detail: buildHermesAuditDetail({
      ownerUserId: input.ownerUserId,
      repSlug: input.repSlug,
      actor: input.actor,
      sessionId: input.sessionId,
      runId: input.runId ?? null,
      provider: input.provider ?? null,
      model: input.model ?? null,
      summary: input.messageSummary ?? input.approvalSummary ?? input.errorSummary ?? null,
      extra: {
        messageSummary: input.messageSummary ?? null,
        errorSummary: input.errorSummary ?? null,
        approvalSummary: input.approvalSummary ?? null,
      },
    }),
  });
}

export async function listHermesAuditLogsForOwner(
  ownerUserId: string,
  limit = 50,
): Promise<HermesAuditLogRecord[]> {
  const rows = await prisma.hermesAuditLog.findMany({
    where: { ownerUserId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return rows.map((row) => ({
    id: row.id,
    ownerUserId: row.ownerUserId,
    actor: row.actor,
    actionId: row.actionId,
    eventType: row.eventType as HermesAuditEventType,
    detail:
      row.detail && typeof row.detail === "object" && !Array.isArray(row.detail)
        ? (row.detail as Record<string, unknown>)
        : {},
    createdAt: row.createdAt.toISOString(),
  }));
}
