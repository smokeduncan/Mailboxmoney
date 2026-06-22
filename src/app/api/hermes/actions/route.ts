import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { getHermesAuthorizationForRep } from "@/lib/hermes/authorization";
import { listHermesActionsForOwner, submitHermesAction } from "@/lib/hermes/registry";
import type { HermesPolicyMode } from "@/lib/hermes/policy";

function isPolicyMode(value: unknown): value is HermesPolicyMode {
  return value === "observe" || value === "draft" || value === "recommend" || value === "execute";
}

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const authz = await getHermesAuthorizationForRep(auth.session.repSlug);
  if (!authz) {
    return jsonResponse({ error: "Hermes owner not found" }, 404);
  }

  const url = new URL(request.url);
  const requestedLimit = Number(url.searchParams.get("limit") ?? "20");
  const limit = Number.isInteger(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), 50)
    : 20;

  const items = await listHermesActionsForOwner(authz.manifest.ownerUserId, limit);

  return jsonResponse({ items });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  if (body && typeof body === "object" && "context" in body) {
    const context = (body as { context?: { mode?: unknown } }).context;
    if (context?.mode !== undefined && !isPolicyMode(context.mode)) {
      return jsonResponse({ error: "Invalid context.mode" }, 400);
    }
  }

  const result = await submitHermesAction(auth.session.repSlug, auth.session.displayName, body);

  if (!result.ok) {
    return jsonResponse(
      {
        error: result.error,
        evaluation: result.evaluation,
      },
      result.status,
    );
  }

  const statusCode =
    result.evaluation.decision === "blocked"
      ? 403
      : result.evaluation.decision === "approval_required"
        ? 202
        : 200;

  return jsonResponse(
    {
      action: result.action,
      evaluation: result.evaluation,
    },
    statusCode,
  );
}
