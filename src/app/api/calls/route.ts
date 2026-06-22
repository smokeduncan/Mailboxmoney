import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { listAiCallsForOrg } from "@/lib/crm/call-outcomes";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const url = new URL(request.url);
  const status = url.searchParams.get("status")?.trim() || undefined;
  const requestedLimit = Number(url.searchParams.get("limit") ?? "50");
  const limit = Number.isInteger(requestedLimit) ? requestedLimit : 50;

  const items = await listAiCallsForOrg(auth.session.repSlug, { status, limit });

  return jsonResponse({ items });
}
