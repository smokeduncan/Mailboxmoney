import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { listHermesAuditLogsForOwner } from "@/lib/hermes/audit";
import { getHermesAuthorizationForRep } from "@/lib/hermes/authorization";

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
  const requestedLimit = Number(url.searchParams.get("limit") ?? "50");
  const limit = Number.isInteger(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), 100)
    : 50;

  const items = await listHermesAuditLogsForOwner(authz.manifest.ownerUserId, limit);

  return jsonResponse({ items });
}
