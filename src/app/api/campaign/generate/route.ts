import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { generateCampaignAssets } from "@/lib/campaign/generate-service";
import { isSupportedGenerationAssetType } from "@/lib/campaign/generation";

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  let body: {
    assetType?: string;
    goal?: string;
    tone?: string;
    audience?: string;
    variantCount?: number;
    funnelSlug?: string;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  if (body.assetType && !isSupportedGenerationAssetType(body.assetType)) {
    return jsonResponse({ error: "Unsupported assetType for generation" }, 400);
  }

  const result = await generateCampaignAssets(
    auth.session.repSlug,
    {
      assetType: body.assetType as never,
      goal: body.goal ?? "",
      tone: body.tone,
      audience: body.audience,
      variantCount: body.variantCount,
      funnelSlug: body.funnelSlug,
    },
    `rep:${auth.session.repSlug}`,
  );

  if (!result.ok) {
    const status =
      result.code === "rep_not_found"
        ? 404
        : result.code === "unsafe_claim_request" ||
            result.code === "unsupported_asset_type" ||
            result.code === "missing_goal" ||
            result.code === "invalid_variant_count"
          ? 400
          : 422;

    return jsonResponse({ error: result.error, code: result.code }, status);
  }

  return jsonResponse(
    {
      assets: result.assets,
      draftOnly: true,
      message: "Drafts saved for compliance review. Nothing was published, sent, or launched.",
    },
    201,
  );
}
