import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import {
  toPublicNasCredentialPayload,
  validateNasCredentials,
} from "@/lib/integrations/nas-credentials";
import { redactIntegrationPayload } from "@/lib/integrations/redact";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const validation = validateNasCredentials();
  return jsonResponse(redactIntegrationPayload(toPublicNasCredentialPayload(validation)));
}
