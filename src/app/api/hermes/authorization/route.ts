import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import {
  getHermesAuthorizationForRep,
  updateHermesAuthorizationForRep,
} from "@/lib/hermes/authorization";
import type { HermesAuthorizationUpdateInput } from "@/lib/hermes/types";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const result = await getHermesAuthorizationForRep(auth.session.repSlug);
  if (!result) {
    return jsonResponse({ error: "Hermes owner not found" }, 404);
  }

  return jsonResponse({
    manifest: result.manifest,
    canManage: result.canManage,
  });
}

export async function PUT(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  let body: HermesAuthorizationUpdateInput;
  try {
    body = (await request.json()) as HermesAuthorizationUpdateInput;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const result = await updateHermesAuthorizationForRep(
    auth.session.repSlug,
    body,
    auth.session.displayName,
  );

  if (!result.ok) {
    return jsonResponse(
      {
        error: result.error,
        details: result.details,
      },
      result.status,
    );
  }

  return jsonResponse({ manifest: result.manifest, canManage: true });
}
