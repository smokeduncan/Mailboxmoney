import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { logHermesPolicyDecision } from "@/lib/hermes/audit";
import { evaluateHermesActionForRep } from "@/lib/hermes/policy-service";
import type { HermesActionContext, HermesPolicyMode } from "@/lib/hermes/policy";
import type { HermesActionKey } from "@/lib/hermes/types";
import { isHermesActionKey } from "@/lib/hermes/actions";

type PolicyEvaluateBody = {
  actionKey?: HermesActionKey;
  context?: HermesActionContext;
};

function isPolicyMode(value: unknown): value is HermesPolicyMode {
  return value === "observe" || value === "draft" || value === "recommend" || value === "execute";
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  let body: PolicyEvaluateBody;
  try {
    body = (await request.json()) as PolicyEvaluateBody;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const actionKey = body.actionKey?.trim();
  if (!actionKey || !isHermesActionKey(actionKey)) {
    return jsonResponse({ error: "Valid actionKey is required" }, 400);
  }

  const context = body.context ?? {};
  if (context.mode !== undefined && !isPolicyMode(context.mode)) {
    return jsonResponse({ error: "Invalid context.mode" }, 400);
  }

  const result = await evaluateHermesActionForRep(auth.session.repSlug, actionKey, context);
  if (!result) {
    return jsonResponse({ error: "Hermes owner not found" }, 404);
  }

  await logHermesPolicyDecision({
    ownerUserId: result.ownerUserId,
    actor: auth.session.displayName,
    repSlug: auth.session.repSlug,
    actionKey,
    evaluation: result.evaluation,
  });

  return jsonResponse({
    ownerUserId: result.ownerUserId,
    evaluation: result.evaluation,
  });
}
