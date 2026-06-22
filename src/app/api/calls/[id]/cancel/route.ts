import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { cancelAiCallOutcome } from "@/lib/crm/call-outcomes";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  let body: { reason?: string };
  try {
    body = (await request.json()) as { reason?: string };
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const { id } = await context.params;
  const result = await cancelAiCallOutcome(
    id,
    auth.session.repSlug,
    auth.session.displayName,
    body.reason ?? "",
  );

  if (!result.ok) {
    return jsonResponse({ error: result.error }, result.status ?? 400);
  }

  return jsonResponse({ call: result.call });
}
