import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import {
  toPublicNasCredentialPayload,
  validateNasCredentials,
} from "@/lib/integrations/nas-credentials";
import { redactIntegrationPayload } from "@/lib/integrations/redact";

export async function POST() {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const validation = validateNasCredentials();

  if (validation.readiness === "forbidden") {
    return jsonResponse(
      redactIntegrationPayload({
        status: "rejected",
        ...toPublicNasCredentialPayload(validation),
      }),
      400,
    );
  }

  return jsonResponse(
    redactIntegrationPayload({
      status: "manual_env_required",
      message:
        "Nas credentials are configured through server environment variables in v1. Set the official Nas API base URL, community ID, and server-only API token on the host.",
      ...toPublicNasCredentialPayload(validation),
    }),
    validation.readiness === "ready" ? 200 : 501,
  );
}
