import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { rejectHermesAction } from "@/lib/hermes/approvals";

type RouteContext = {
  params: Promise<{ id: string }>;
};

type RejectBody = {
  reason?: string;
};

export async function POST(request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;
  const approvalId = id?.trim();

  if (!approvalId) {
    return jsonResponse({ error: "Approval id is required" }, 400);
  }

  let body: RejectBody = {};
  try {
    body = (await request.json()) as RejectBody;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const result = await rejectHermesAction(
    auth.session.repSlug,
    auth.session.displayName,
    approvalId,
    body.reason,
  );

  if (!result.ok) {
    return jsonResponse({ error: result.error }, result.status);
  }

  return jsonResponse({
    approval: result.approval,
    actionStatus: result.actionStatus,
  });
}
