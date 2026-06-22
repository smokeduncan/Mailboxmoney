import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { completeAiCallOutcome } from "@/lib/crm/call-outcomes";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const { id } = await context.params;
  const result = await completeAiCallOutcome(id, auth.session.repSlug, auth.session.displayName, {
    outcome: typeof body.outcome === "string" ? body.outcome : undefined,
    disposition: typeof body.disposition === "string" ? body.disposition : undefined,
    durationSec: typeof body.durationSec === "number" ? body.durationSec : undefined,
    transcriptSummary: typeof body.transcriptSummary === "string" ? body.transcriptSummary : undefined,
    transcriptText: typeof body.transcriptText === "string" ? body.transcriptText : undefined,
    rebuttalIds: Array.isArray(body.rebuttalIds)
      ? body.rebuttalIds.filter((value): value is string => typeof value === "string")
      : undefined,
    outcomeNotes: typeof body.outcomeNotes === "string" ? body.outcomeNotes : undefined,
    nextStep: typeof body.nextStep === "string" ? body.nextStep : undefined,
  });

  if (!result.ok) {
    return jsonResponse({ error: result.error }, result.status ?? 400);
  }

  return jsonResponse({ call: result.call });
}
