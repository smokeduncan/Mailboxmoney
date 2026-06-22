import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { getCampaignAsset, updateCampaignAsset } from "@/lib/campaign/assets";
import { isCampaignAssetType, isCampaignComplianceStatus } from "@/lib/campaign/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;
  const asset = await getCampaignAsset(auth.session.repSlug, id);
  if (!asset) return jsonResponse({ error: "Asset not found" }, 404);

  return jsonResponse({ asset });
}

export async function PUT(request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;

  let body: {
    title?: string;
    assetType?: string;
    content?: string;
    targetAudience?: string | null;
    funnelSlug?: string | null;
    complianceStatus?: string;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  if (body.assetType && !isCampaignAssetType(body.assetType)) {
    return jsonResponse({ error: "Invalid assetType" }, 400);
  }

  if (body.complianceStatus && !isCampaignComplianceStatus(body.complianceStatus)) {
    return jsonResponse({ error: "Invalid complianceStatus" }, 400);
  }

  if (body.complianceStatus === "archived") {
    return jsonResponse({ error: "Use archive route to archive assets" }, 400);
  }

  const asset = await updateCampaignAsset(
    auth.session.repSlug,
    id,
    {
      title: body.title,
      assetType: body.assetType as never,
      content: body.content,
      targetAudience: body.targetAudience,
      funnelSlug: body.funnelSlug,
      complianceStatus: body.complianceStatus as never,
    },
    `rep:${auth.session.repSlug}`,
  );

  if (!asset) return jsonResponse({ error: "Asset not found or archived" }, 404);

  return jsonResponse({ asset });
}
