import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { getCrmLeadDetail } from "@/lib/crm/profile";
import { syncLeadProfileFromSession } from "@/lib/crm/sync";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;
  const existing = await getCrmLeadDetail(auth.session.repSlug, id);
  if (!existing) return jsonResponse({ error: "Lead not found" }, 404);

  const lead = await syncLeadProfileFromSession(existing.sessionId, `extract:${auth.session.repSlug}`);
  return jsonResponse({ lead });
}
