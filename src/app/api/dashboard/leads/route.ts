import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { isLeadStatus, listDashboardLeads, updateLeadStatus } from "@/lib/dashboard/leads";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const leads = await listDashboardLeads(auth.session.repSlug);
  if (!leads) {
    return jsonResponse({ error: "Rep not found" }, 404);
  }

  return jsonResponse(leads);
}

export async function PATCH(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  let body: { sessionId?: string; status?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const sessionId = body.sessionId?.trim();
  const status = body.status?.trim();

  if (!sessionId || !status) {
    return jsonResponse({ error: "sessionId and status are required" }, 400);
  }

  if (!isLeadStatus(status)) {
    return jsonResponse({ error: "Invalid status" }, 400);
  }

  const lead = await updateLeadStatus(auth.session.repSlug, sessionId, status);
  if (!lead) {
    return jsonResponse({ error: "Lead not found" }, 404);
  }

  return jsonResponse({ lead });
}
