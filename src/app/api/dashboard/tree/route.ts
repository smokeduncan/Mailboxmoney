import { isDatabaseConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { getTeamTree } from "@/lib/dashboard/tree";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  const tree = await getTeamTree(auth.session.repSlug);
  if (!tree) {
    return jsonResponse({ error: "Rep not found" }, 404);
  }

  return jsonResponse(tree);
}
