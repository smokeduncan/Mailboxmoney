import { isDatabaseConfigured } from "@/lib/env";
import { authorizeCronRequest, isCronConfigured } from "@/lib/cron-auth";
import { jsonResponse } from "@/lib/dashboard/api";
import { processPendingFollowUpJobs } from "@/lib/crm/nurture";

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  if (!isCronConfigured()) {
    return jsonResponse({ error: "CRON_SECRET is not configured" }, 503);
  }

  if (!authorizeCronRequest(request)) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const result = await processPendingFollowUpJobs(new Date());
  return jsonResponse(result);
}
