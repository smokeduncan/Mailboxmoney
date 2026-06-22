import { isDatabaseConfigured } from "@/lib/env";

import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";

import {

  isConsentChannel,

  listConsentRecordsForSession,

  recordConsent,

  revokeConsent,

} from "@/lib/crm/consent";

import { getCrmLeadDetail } from "@/lib/crm/profile";

import { syncLeadProfileFromSession } from "@/lib/crm/sync";



type RouteContext = { params: Promise<{ id: string }> };



export async function POST(request: Request, context: RouteContext) {

  if (!isDatabaseConfigured()) {

    return jsonResponse({ error: "Database not configured" }, 503);

  }



  const auth = await requireDashboardApiSession();

  if (!auth.session) return auth.response;



  const { id } = await context.params;



  let body: {

    channel?: string;

    granted?: boolean;

    source?: string;

    capturedText?: string;

    context?: Record<string, unknown>;

  };

  try {

    body = (await request.json()) as typeof body;

  } catch {

    return jsonResponse({ error: "Invalid JSON body" }, 400);

  }



  const channel = body.channel?.trim();

  if (!channel || !isConsentChannel(channel)) {

    return jsonResponse({ error: "Valid channel is required (email, sms, voice)" }, 400);

  }



  const lead = await getCrmLeadDetail(auth.session.repSlug, id);

  if (!lead) return jsonResponse({ error: "Lead not found" }, 404);



  const granted = Boolean(body.granted);

  const source = body.source?.trim() || `rep:${auth.session.repSlug}`;



  if (granted) {

    await recordConsent({

      sessionId: lead.sessionId,

      channel,

      granted: true,

      source,

      capturedText: body.capturedText,

      context: body.context,

      recordedBy: auth.session.displayName,

      leadProfileId: lead.id,

    });

  } else {

    await revokeConsent({

      sessionId: lead.sessionId,

      channel,

      source,

      capturedText: body.capturedText,

      recordedBy: auth.session.displayName,

    });

  }



  const refreshed = await syncLeadProfileFromSession(lead.sessionId, auth.session.displayName);

  const ledger = await listConsentRecordsForSession(lead.sessionId);



  return jsonResponse({ lead: refreshed, ledger });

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



  const ledger = await listConsentRecordsForSession(lead.sessionId);



  return jsonResponse({

    consent: lead.consent,

    sessionId: lead.sessionId,

    ledger,

  });

}


