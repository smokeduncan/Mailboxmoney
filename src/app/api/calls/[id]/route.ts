import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { getScopedAiCall, resolveRebuttalTitles } from "@/lib/crm/call-outcomes";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;
  const call = await getScopedAiCall(id, auth.session.repSlug);
  if (!call) return jsonResponse({ error: "Call not found" }, 404);

  const rebuttals = await resolveRebuttalTitles(call.rebuttalIds);

  return jsonResponse({ call, rebuttals });
}
