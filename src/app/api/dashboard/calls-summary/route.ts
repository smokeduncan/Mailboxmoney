import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { getCallsSummary } from "@/lib/dashboard/panels";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const summary = await getCallsSummary(auth.session.repSlug);
  if (!summary) {
    return jsonResponse({ error: "Rep not found" }, 404);
  }

  return jsonResponse(summary);
}
