import { isDatabaseConfigured } from "@/lib/env";
import { incrementRebuttalUsage, matchRebuttal } from "@/lib/rebuttal";

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  let body: { message?: string; recordUsage?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const message = body.message?.trim();
  if (!message) {
    return jsonResponse({ error: "message is required" }, 400);
  }

  const result = await matchRebuttal(message);
  if (!result.matched) {
    return jsonResponse({ matched: false });
  }

  let usageCount = result.rebuttal.usageCount;
  if (body.recordUsage) {
    usageCount = await incrementRebuttalUsage(result.rebuttal.id);
  }

  return jsonResponse({
    matched: true,
    rebuttal: {
      id: result.rebuttal.id,
      title: result.rebuttal.title,
      tags: result.rebuttal.tags,
      script: result.rebuttal.script,
      complianceNote: result.rebuttal.complianceNote,
      matchedTag: result.rebuttal.matchedTag,
      score: result.rebuttal.score,
      usageCount,
    },
  });
}
