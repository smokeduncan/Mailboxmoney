import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import {
  getNasConnector,
  syncNasIntegrationConnectionHealth,
  toPublicNasHealth,
} from "@/lib/integrations/nas-connector";
import { redactIntegrationPayload } from "@/lib/integrations/redact";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const health = await syncNasIntegrationConnectionHealth(getNasConnector());
  return jsonResponse(redactIntegrationPayload(toPublicNasHealth(health)));
}
