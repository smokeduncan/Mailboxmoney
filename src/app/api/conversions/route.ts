import { isDatabaseConfigured } from "@/lib/env";
import { isSupportedConversionType } from "@/lib/conversion-routing";
import { recordConversion } from "@/lib/conversions";
import { normalizeRepSlug } from "@/lib/rep";

type ConversionRequestBody = {
  sessionId?: string;
  repSlug?: string;
  type?: string;
  amount?: number;
  volume?: number;
};

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  let body: ConversionRequestBody;
  try {
    body = (await request.json()) as ConversionRequestBody;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const repSlug = normalizeRepSlug(body.repSlug ?? "");
  const sessionId = body.sessionId?.trim();
  const type = body.type?.trim();

  if (!type || !isSupportedConversionType(type)) {
    return jsonResponse({ error: "Invalid conversion type" }, 400);
  }

  const conversion = await recordConversion({
    sessionId,
    repSlug,
    type,
    amount: body.amount,
    volume: body.volume,
  });

  if (!conversion) {
    return jsonResponse({ error: "Session or rep not found" }, 404);
  }

  return jsonResponse(conversion);
}
