import { isDatabaseConfigured } from "@/lib/env";
import {
  clearDashboardSession,
  createDashboardSession,
  getDashboardSession,
  isDashboardAccessTokenValid,
} from "@/lib/dashboard-auth";
import { jsonResponse } from "@/lib/dashboard/api";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const session = await getDashboardSession();
  if (!session) {
    return jsonResponse({ authenticated: false }, 401);
  }

  return jsonResponse({ authenticated: true, ...session });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  let body: { repSlug?: string; accessToken?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  if (!isDashboardAccessTokenValid(body.accessToken)) {
    return jsonResponse({ error: "Invalid access token" }, 401);
  }

  const repSlug = body.repSlug?.trim();
  if (!repSlug) {
    return jsonResponse({ error: "repSlug is required" }, 400);
  }

  const session = await createDashboardSession(repSlug);
  if (!session) {
    return jsonResponse({ error: "Rep not found" }, 404);
  }

  return jsonResponse({ authenticated: true, ...session });
}

export async function DELETE() {
  await clearDashboardSession();
  return jsonResponse({ authenticated: false });
}
