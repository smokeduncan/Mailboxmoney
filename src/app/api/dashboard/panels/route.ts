import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import {
  getHermesApprovals,
  getIntegrationHealth,
  getRecentHermesActions,
  getRebuttalPanelItems,
} from "@/lib/dashboard/panels";
import { getHermesAuthorizationForRep } from "@/lib/hermes/authorization";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const panel = new URL(request.url).searchParams.get("panel");
  let hermesOwnerUserId: string | undefined;

  if (panel === "approvals" || panel === "actions") {
    const authz = await getHermesAuthorizationForRep(auth.session.repSlug);
    if (!authz) {
      return jsonResponse({ error: "Hermes owner not found" }, 404);
    }

    hermesOwnerUserId = authz.manifest.ownerUserId;
  }

  switch (panel) {
    case "rebuttals":
      return jsonResponse({ items: await getRebuttalPanelItems() });
    case "approvals":
      return jsonResponse({ items: await getHermesApprovals(hermesOwnerUserId) });
    case "actions":
      return jsonResponse({ items: await getRecentHermesActions(hermesOwnerUserId) });
    case "health":
      return jsonResponse({ items: await getIntegrationHealth() });
    default:
      return jsonResponse({ error: "panel query param is required" }, 400);
  }
}
