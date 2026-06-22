import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { createCampaignAsset, listCampaignAssets } from "@/lib/campaign/assets";
import {
  isCampaignAssetType,
  isCampaignComplianceStatus,
  isCampaignListScope,
} from "@/lib/campaign/types";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const url = new URL(request.url);
  const statusParam = url.searchParams.get("status");
  const typeParam = url.searchParams.get("type");
  const scopeParam = url.searchParams.get("scope") ?? "org";
  const includeArchived = url.searchParams.get("includeArchived") === "true";

  if (!isCampaignListScope(scopeParam)) {
    return jsonResponse({ error: "Invalid scope" }, 400);
  }

  if (statusParam && !isCampaignComplianceStatus(statusParam)) {
    return jsonResponse({ error: "Invalid status" }, 400);
  }

  if (typeParam && !isCampaignAssetType(typeParam)) {
    return jsonResponse({ error: "Invalid asset type" }, 400);
  }

  const result = await listCampaignAssets(auth.session.repSlug, {
    scope: scopeParam,
    status: statusParam && isCampaignComplianceStatus(statusParam) ? statusParam : undefined,
    assetType: typeParam && isCampaignAssetType(typeParam) ? typeParam : undefined,
    includeArchived,
  });

  if (!result) return jsonResponse({ error: "Rep not found" }, 404);

  return jsonResponse(result);
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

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

  const title = body.title?.trim();
  const content = body.content ?? "";
  const assetType = body.assetType?.trim();

  if (!title) return jsonResponse({ error: "title is required" }, 400);
  if (!assetType || !isCampaignAssetType(assetType)) {
    return jsonResponse({ error: "Valid assetType is required" }, 400);
  }
  if (!content.trim()) return jsonResponse({ error: "content is required" }, 400);

  if (body.complianceStatus && !isCampaignComplianceStatus(body.complianceStatus)) {
    return jsonResponse({ error: "Invalid complianceStatus" }, 400);
  }

  if (body.complianceStatus === "archived") {
    return jsonResponse({ error: "Use archive route to archive assets" }, 400);
  }

  const asset = await createCampaignAsset(
    auth.session.repSlug,
    {
      title,
      assetType,
      content,
      targetAudience: body.targetAudience,
      funnelSlug: body.funnelSlug,
      complianceStatus: body.complianceStatus as never,
    },
    `rep:${auth.session.repSlug}`,
  );

  if (!asset) return jsonResponse({ error: "Rep not found" }, 404);

  return jsonResponse({ asset }, 201);
}
