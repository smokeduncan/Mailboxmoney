import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { startAiCallReview } from "@/lib/crm/call-outcomes";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;
  const result = await startAiCallReview(id, auth.session.repSlug, auth.session.displayName);

  if (!result.ok) {
    return jsonResponse({ error: result.error }, result.status ?? 400);
  }

  return jsonResponse({ call: result.call });
}
