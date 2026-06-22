import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { archiveCampaignAsset } from "@/lib/campaign/assets";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;
  const asset = await archiveCampaignAsset(auth.session.repSlug, id, `rep:${auth.session.repSlug}`);

  if (!asset) return jsonResponse({ error: "Asset not found" }, 404);

  return jsonResponse({ asset });
}
