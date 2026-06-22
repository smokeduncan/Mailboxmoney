import { NextResponse } from "next/server";
import { getDashboardSessionForApiRequest } from "@/lib/dashboard-auth";

export async function requireDashboardApiSession() {
  const session = await getDashboardSessionForApiRequest();
  if (!session) {
    return { session: null, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  return { session, response: null };
}

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export { jsonResponse };
