import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { createLeadNote } from "@/lib/crm/profile";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;

  let body: { content?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  if (!body.content?.trim()) {
    return jsonResponse({ error: "content is required" }, 400);
  }

  const lead = await createLeadNote(auth.session.repSlug, id, {
    content: body.content.trim(),
    author: auth.session.displayName,
  });

  if (!lead) return jsonResponse({ error: "Lead not found" }, 404);

  return jsonResponse({ lead }, 201);
}
