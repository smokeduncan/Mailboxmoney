import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { scheduleNurtureSequence } from "@/lib/crm/nurture";
import { getCrmLeadDetail } from "@/lib/crm/profile";
import type { FollowUpChannel } from "@prisma/client";

type RouteContext = { params: Promise<{ id: string }> };

function isFollowUpChannel(value: string): value is FollowUpChannel {
  return value === "email" || value === "sms" || value === "voice";
}

export async function POST(request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const { id } = await context.params;

  let body: { channel?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }

  const channelInput = body.channel?.trim();
  const channel = channelInput && isFollowUpChannel(channelInput) ? channelInput : "email";

  const lead = await getCrmLeadDetail(auth.session.repSlug, id);
  if (!lead) return jsonResponse({ error: "Lead not found" }, 404);

  const result = await scheduleNurtureSequence({
    sessionId: lead.sessionId,
    channel,
    scheduledBy: auth.session.displayName,
  });

  if (!result.ok) {
    return jsonResponse({ error: result.error }, 400);
  }

  return jsonResponse({
    jobs: result.jobs,
    alreadyScheduled: result.alreadyScheduled,
  });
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

  const { listFollowUpJobsForSession } = await import("@/lib/crm/follow-up");
  const jobs = await listFollowUpJobsForSession(lead.sessionId);

  return jsonResponse({ sessionId: lead.sessionId, jobs });
}
