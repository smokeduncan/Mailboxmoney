import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { approveHermesAction } from "@/lib/hermes/approvals";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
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

  const result = await approveHermesAction(
    auth.session.repSlug,
    auth.session.displayName,
    approvalId,
  );

  if (!result.ok) {
    return jsonResponse({ error: result.error }, result.status);
  }

  return jsonResponse({
    approval: result.approval,
    actionStatus: result.actionStatus,
  });
}
