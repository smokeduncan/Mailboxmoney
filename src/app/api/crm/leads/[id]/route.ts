import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { getCrmLeadDetail, updateCrmLead } from "@/lib/crm/profile";
import { isPipelineStage } from "@/lib/crm/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;
  const lead = await getCrmLeadDetail(auth.session.repSlug, id);
  if (!lead) return jsonResponse({ error: "Lead not found" }, 404);

  return jsonResponse({ lead });
}

export async function PUT(request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;

  let body: Record<string, string | undefined>;
  try {
    body = (await request.json()) as Record<string, string | undefined>;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  if (body.pipelineStage && !isPipelineStage(body.pipelineStage)) {
    return jsonResponse({ error: "Invalid pipeline stage" }, 400);
  }

  const lead = await updateCrmLead(
    auth.session.repSlug,
    id,
    {
      displayName: body.displayName,
      email: body.email,
      phone: body.phone,
      location: body.location,
      timezone: body.timezone,
      preferredContact: body.preferredContact,
      pipelineStage: body.pipelineStage as never,
      intentClass: body.intentClass,
    },
    `rep:${auth.session.repSlug}`,
  );

  if (!lead) return jsonResponse({ error: "Lead not found" }, 404);

  return jsonResponse({ lead });
}
