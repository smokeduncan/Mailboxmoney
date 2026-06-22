import { isDatabaseConfigured } from "@/lib/env";
import {
  createKnowledgeDoc,
  createKnowledgeDocFromUpload,
  listKnowledgeDocs,
} from "@/lib/knowledge-doc";

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const category = new URL(request.url).searchParams.get("category") ?? undefined;
  const result = await listKnowledgeDocs(category);

  if ("error" in result) {
    return jsonResponse({ error: result.error }, 400);
  }

  return jsonResponse({ docs: result.docs });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return jsonResponse({ error: "Invalid multipart body" }, 400);
    }

    const file = formData.get("file");
    const category = String(formData.get("category") ?? "").trim();
    const title = String(formData.get("title") ?? "").trim() || undefined;

    if (!(file instanceof File)) {
      return jsonResponse({ error: "file is required" }, 400);
    }

    if (!category) {
      return jsonResponse({ error: "category is required" }, 400);
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const result = await createKnowledgeDocFromUpload({
      filename: file.name,
      bytes,
      category,
      title,
    });

    if ("error" in result) {
      return jsonResponse({ error: result.error, code: result.code }, 400);
    }

    return jsonResponse({ ...result.doc, embedding: result.embedding }, 201);
  }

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

  const result = await createKnowledgeDoc({
    title: body.title ?? "",
    category: body.category ?? "",
    content: body.content ?? "",
    source: body.source,
  });

  if ("error" in result) {
    return jsonResponse({ error: result.error, code: result.code }, 400);
  }

  return jsonResponse({ ...result.doc, embedding: result.embedding }, 201);
}
