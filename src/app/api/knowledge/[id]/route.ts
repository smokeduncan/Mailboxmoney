import { isDatabaseConfigured } from "@/lib/env";
import {
  deleteKnowledgeDoc,
  getKnowledgeDocById,
  updateKnowledgeDoc,
} from "@/lib/knowledge-doc";

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status });
}

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const { id } = await context.params;
  const doc = await getKnowledgeDocById(id);

  if (!doc) {
    return jsonResponse({ error: "Knowledge doc not found" }, 404);
  }

  return jsonResponse(doc);
}

export async function PUT(request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const { id } = await context.params;

  let body: {
    title?: string;
    category?: string;
    content?: string;
    source?: string;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const result = await updateKnowledgeDoc(id, body);

  if (!result) {
    return jsonResponse({ error: "Knowledge doc not found" }, 404);
  }

  if ("error" in result) {
    return jsonResponse({ error: result.error, code: result.code }, 400);
  }

  return jsonResponse({ ...result.doc, embedding: result.embedding });
}

export async function DELETE(_request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const { id } = await context.params;
  const deleted = await deleteKnowledgeDoc(id);

  if (!deleted) {
    return jsonResponse({ error: "Knowledge doc not found" }, 404);
  }

  return jsonResponse({ ok: true });
}
