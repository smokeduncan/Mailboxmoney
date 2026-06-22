import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { getHermesAuthorizationForRep } from "@/lib/hermes/authorization";
import { listPendingHermesApprovals } from "@/lib/hermes/approvals";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const authz = await getHermesAuthorizationForRep(auth.session.repSlug);
  if (!authz) {
    return jsonResponse({ error: "Hermes owner not found" }, 404);
  }

  const items = await listPendingHermesApprovals(authz.manifest.ownerUserId);

  return jsonResponse({ items });
}
