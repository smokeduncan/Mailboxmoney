import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { listCrmLeads } from "@/lib/crm/profile";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const url = new URL(request.url);
  const filters = {
    stage: url.searchParams.get("stage") ?? undefined,
    intent: url.searchParams.get("intent") ?? undefined,
    scoreBand: url.searchParams.get("scoreBand") ?? undefined,
    objection: url.searchParams.get("objection") ?? undefined,
    consent: url.searchParams.get("consent") ?? undefined,
  };

  const result = await listCrmLeads(auth.session.repSlug, filters);
  if (!result) return jsonResponse({ error: "Rep not found" }, 404);

  return jsonResponse(result);
}
