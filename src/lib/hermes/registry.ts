import type { HermesActionStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { logHermesActionSubmissionEvents } from "@/lib/hermes/audit";
import { getActionDefinition, isHermesActionKey } from "@/lib/hermes/actions";
import { evaluateHermesActionForRep } from "@/lib/hermes/policy-service";
import type {
  HermesActionContext,
  HermesPolicyEvaluation,
  HermesPolicyMode,
} from "@/lib/hermes/policy";
import type { HermesActionKey } from "@/lib/hermes/types";

export type HermesActionRequestInput = {
  actionKey: HermesActionKey;
  payload?: HermesActionPayload;
  context?: HermesActionContext;
  targetId?: string;
  summary?: string;
};

export type HermesActionRecord = {
  id: string;
  actionType: HermesActionKey;
  status: HermesActionStatus;
  requestedBy: string;
  createdAt: string;
  approvalId: string | null;
  payload: Record<string, unknown>;
};

type HermesActionPayload = Record<string, Prisma.InputJsonValue | null>;

export type HermesActionSubmitResult =
  | {
      ok: true;
      action: HermesActionRecord;
      evaluation: HermesPolicyEvaluation;
    }
  | {
      ok: false;
      status: number;
      error: string;
      evaluation?: HermesPolicyEvaluation;
    };

const MAX_SUMMARY_LENGTH = 500;
const MAX_PAYLOAD_KEYS = 20;

function isPolicyMode(value: unknown): value is HermesPolicyMode {
  return value === "observe" || value === "draft" || value === "recommend" || value === "execute";
}

function normalizeJsonPayload(payload: Record<string, unknown>): HermesActionPayload | null {
  try {
    return JSON.parse(JSON.stringify(payload)) as HermesActionPayload;
  } catch {
    return null;
  }
}

function mapDecisionToStatus(decision: HermesPolicyEvaluation["decision"]): HermesActionStatus {
  if (decision === "blocked") return "blocked";
  if (decision === "approval_required") return "approval_required";
  return "executed";
}

function validateActionRequest(body: unknown):
  | { ok: true; input: HermesActionRequestInput }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Request body must be an object" };
  }

  const record = body as Record<string, unknown>;
  const actionKey = typeof record.actionKey === "string" ? record.actionKey.trim() : "";

  if (!actionKey || !isHermesActionKey(actionKey)) {
    return { ok: false, error: "Unknown or missing actionKey" };
  }

  if (!getActionDefinition(actionKey)) {
    return { ok: false, error: "Unknown or missing actionKey" };
  }

  const summary = typeof record.summary === "string" ? record.summary.trim() : undefined;
  if (summary && summary.length > MAX_SUMMARY_LENGTH) {
    return { ok: false, error: `summary must be at most ${MAX_SUMMARY_LENGTH} characters` };
  }

  const targetId = typeof record.targetId === "string" ? record.targetId.trim() : undefined;
  if (
    record.payload !== undefined &&
    (record.payload === null || typeof record.payload !== "object" || Array.isArray(record.payload))
  ) {
    return { ok: false, error: "payload must be an object" };
  }

  const payload = record.payload ? normalizeJsonPayload(record.payload as Record<string, unknown>) : {};
  if (!payload) {
    return { ok: false, error: "payload must be JSON serializable" };
  }

  if (Object.keys(payload).length > MAX_PAYLOAD_KEYS) {
    return { ok: false, error: `payload may contain at most ${MAX_PAYLOAD_KEYS} keys` };
  }

  if (
    record.context !== undefined &&
    (record.context === null || typeof record.context !== "object" || Array.isArray(record.context))
  ) {
    return { ok: false, error: "context must be an object" };
  }

  const context = record.context ? (record.context as HermesActionContext) : undefined;

  if (context?.mode !== undefined && !isPolicyMode(context.mode)) {
    return { ok: false, error: "Invalid context.mode" };
  }

  return {
    ok: true,
    input: {
      actionKey,
      payload,
      context,
      targetId: targetId || undefined,
      summary: summary || undefined,
    },
  };
}

function buildStoredPayload(input: {
  request: HermesActionRequestInput;
  repSlug: string;
  ownerUserId: string;
  requestedBy: string;
  evaluation: HermesPolicyEvaluation;
}): HermesActionPayload {
  return {
    ...input.request.payload,
    ownerUserId: input.ownerUserId,
    repSlug: input.repSlug,
    requestedByDisplayName: input.requestedBy,
    targetId: input.request.targetId ?? null,
    summary: input.request.summary ?? null,
    context: input.request.context ?? null,
    policy: {
      decision: input.evaluation.decision,
      level: input.evaluation.level,
      blockedReason: input.evaluation.blockedReason,
      requiresApproval: input.evaluation.requiresApproval,
      complianceNotes: input.evaluation.complianceNotes,
    },
  };
}

function mapActionRow(row: {
  id: string;
  actionType: string;
  status: HermesActionStatus;
  requestedBy: string;
  createdAt: Date;
  payload: unknown;
  approval: { id: string } | null;
}): HermesActionRecord {
  return {
    id: row.id,
    actionType: row.actionType as HermesActionKey,
    status: row.status,
    requestedBy: row.requestedBy,
    createdAt: row.createdAt.toISOString(),
    approvalId: row.approval?.id ?? null,
    payload:
      row.payload && typeof row.payload === "object" && !Array.isArray(row.payload)
        ? (row.payload as Record<string, unknown>)
        : {},
  };
}

export async function submitHermesAction(
  repSlug: string,
  requestedBy: string,
  rawInput: unknown,
): Promise<HermesActionSubmitResult> {
  const parsed = validateActionRequest(rawInput);
  if (!parsed.ok) {
    return { ok: false, status: 400, error: parsed.error };
  }

  const input = parsed.input;
  const policy = await evaluateHermesActionForRep(repSlug, input.actionKey, input.context);
  if (!policy) {
    return { ok: false, status: 404, error: "Hermes owner not found" };
  }

  const { evaluation, ownerUserId } = policy;
  const status = mapDecisionToStatus(evaluation.decision);
  const storedPayload = buildStoredPayload({
    request: input,
    repSlug,
    ownerUserId,
    requestedBy,
    evaluation,
  });

  const created = await prisma.$transaction(async (tx) => {
    const action = await tx.hermesAction.create({
      data: {
        actionType: input.actionKey,
        status,
        requestedBy,
        payload: storedPayload,
      },
      include: {
        approval: { select: { id: true } },
      },
    });

    if (evaluation.decision === "approval_required") {
      await tx.hermesApproval.create({
        data: {
          actionId: action.id,
          status: "pending",
        },
      });
    }

    return tx.hermesAction.findUniqueOrThrow({
      where: { id: action.id },
      include: { approval: { select: { id: true } } },
    });
  });

  await logHermesActionSubmissionEvents({
    ownerUserId,
    actor: requestedBy,
    repSlug,
    actionId: created.id,
    actionKey: input.actionKey,
    evaluation,
    summary: input.summary,
    targetId: input.targetId,
  });

  return {
    ok: true,
    action: mapActionRow(created),
    evaluation,
  };
}

export async function listHermesActionsForOwner(
  ownerUserId: string,
  limit = 20,
): Promise<HermesActionRecord[]> {
  const actions = await prisma.hermesAction.findMany({
    where: {
      payload: {
        path: ["ownerUserId"],
        equals: ownerUserId,
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      approval: { select: { id: true } },
    },
  });

  return actions.map(mapActionRow);
}

export { validateActionRequest, mapDecisionToStatus };
