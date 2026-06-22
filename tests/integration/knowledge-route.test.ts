/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as listGet, POST as listPost } from "@/app/api/knowledge/route";
import { DELETE, GET as itemGet, PUT } from "@/app/api/knowledge/[id]/route";
import { env } from "@/lib/env";
import { prisma } from "@/lib/db";
import { KNOWLEDGE_DOC_MAX_BYTES } from "@/lib/knowledge-doc";
import { setEmbeddingProviderForTests } from "@/lib/embeddings";

const hasDatabase = Boolean(env.databaseUrl);
const createdIds: string[] = [];

async function cleanupCreatedDocs() {
  if (createdIds.length === 0) return;
  await prisma.knowledgeDoc.deleteMany({ where: { id: { in: createdIds } } });
  createdIds.length = 0;
}

describe.skipIf(!hasDatabase)("Knowledge API", () => {
  beforeAll(() => {
    setEmbeddingProviderForTests(async () => null);
  });

  afterAll(async () => {
    setEmbeddingProviderForTests(null);
    await cleanupCreatedDocs();
  });

  it("creates, lists, updates, and deletes knowledge docs via JSON", async () => {
    const createResponse = await listPost(
      new Request("http://localhost/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Product overview",
          category: "product",
          content: "Approved product facts only.",
          source: "seed/product-overview.md",
        }),
      }),
    );

    expect(createResponse.status).toBe(201);
    const created = (await createResponse.json()) as {
      id: string;
      category: string;
      embedding: { ok: boolean; error?: string };
    };
    createdIds.push(created.id);
    expect(created.category).toBe("product");
    expect(created.embedding).toEqual({
      ok: false,
      error: "Embedding service unavailable",
    });

    const listResponse = await listGet(new Request("http://localhost/api/knowledge?category=product"));
    expect(listResponse.status).toBe(200);
    const listed = (await listResponse.json()) as { docs: Array<{ id: string }> };
    expect(listed.docs.some((doc) => doc.id === created.id)).toBe(true);

    const getResponse = await itemGet(new Request("http://localhost/api/knowledge/" + created.id), {
      params: Promise.resolve({ id: created.id }),
    });
    expect(getResponse.status).toBe(200);

    const updateResponse = await PUT(
      new Request("http://localhost/api/knowledge/" + created.id, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Updated product overview",
          content: "Updated approved product facts.",
        }),
      }),
      { params: Promise.resolve({ id: created.id }) },
    );
    expect(updateResponse.status).toBe(200);

    const deleteResponse = await DELETE(new Request("http://localhost/api/knowledge/" + created.id), {
      params: Promise.resolve({ id: created.id }),
    });
    expect(deleteResponse.status).toBe(200);
    createdIds.pop();
  });

  it("accepts markdown file uploads and sanitizes content", async () => {
    const formData = new FormData();
    formData.set("category", "disclaimer");
    formData.set(
      "file",
      new File(["\uFEFFNo guaranteed income.\r\nResults vary.\0"], "income-disclaimer.md", {
        type: "text/markdown",
      }),
    );

    const response = await listPost(
      new Request("http://localhost/api/knowledge", {
        method: "POST",
        body: formData,
      }),
    );

    expect(response.status).toBe(201);
    const json = (await response.json()) as { id: string; title: string; content: string };
    createdIds.push(json.id);
    expect(json.title).toBe("income-disclaimer");
    expect(json.content).toBe("No guaranteed income.\nResults vary.");
  });

  it("rejects unsupported upload types", async () => {
    const formData = new FormData();
    formData.set("category", "faq");
    formData.set("file", new File(["binary"], "payload.pdf", { type: "application/pdf" }));

    const response = await listPost(
      new Request("http://localhost/api/knowledge", {
        method: "POST",
        body: formData,
      }),
    );

    expect(response.status).toBe(400);
    const json = (await response.json()) as { code: string };
    expect(json.code).toBe("unsupported_file_type");
  });

  it("rejects oversized uploads", async () => {
    const formData = new FormData();
    formData.set("category", "faq");
    formData.set(
      "file",
      new File([Buffer.alloc(KNOWLEDGE_DOC_MAX_BYTES + 1, 97)], "large.txt", {
        type: "text/plain",
      }),
    );

    const response = await listPost(
      new Request("http://localhost/api/knowledge", {
        method: "POST",
        body: formData,
      }),
    );

    expect(response.status).toBe(400);
    const json = (await response.json()) as { code: string };
    expect(json.code).toBe("file_too_large");
  });

  it("rejects invalid categories", async () => {
    const response = await listPost(
      new Request("http://localhost/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Bad category",
          category: "marketing",
          content: "Unsupported category test",
        }),
      }),
    );

    expect(response.status).toBe(400);
  });
});
