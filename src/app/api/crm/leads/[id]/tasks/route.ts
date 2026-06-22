import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { createLeadTask, getCrmLeadDetail } from "@/lib/crm/profile";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;

  let body: { title?: string; description?: string; channel?: string; dueAt?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  if (!body.title?.trim()) {
    return jsonResponse({ error: "title is required" }, 400);
  }

  const lead = await createLeadTask(
    auth.session.repSlug,
    id,
    {
      title: body.title.trim(),
      description: body.description?.trim(),
      channel: body.channel?.trim(),
      dueAt: body.dueAt,
    },
    `rep:${auth.session.repSlug}`,
  );

  if (!lead) return jsonResponse({ error: "Lead not found" }, 404);

  return jsonResponse({ lead }, 201);
}

export async function GET(_request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;
  const lead = await getCrmLeadDetail(auth.session.repSlug, id);
  if (!lead) return jsonResponse({ error: "Lead not found" }, 404);

  return jsonResponse({ tasks: lead.tasks });
}
