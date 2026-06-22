import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { listCrmLeads } from "@/lib/crm/profile";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const result = await listCrmLeads(auth.session.repSlug);
  if (!result) return jsonResponse({ error: "Rep not found" }, 404);

  const actions = result.leads
    .filter((lead) => lead.nextBestAction)
    .map((lead) => ({
      leadId: lead.id,
      sessionId: lead.sessionId,
      displayName: lead.displayName ?? lead.repDisplayName,
      pipelineStage: lead.pipelineStage,
      scoreBand: lead.scoreBand,
      nextBestAction: lead.nextBestAction,
      executable: lead.nextActionExecutable,
      blockedReason: lead.nextActionBlockedReason,
    }));

  return jsonResponse({ repSlug: result.repSlug, actions });
}
