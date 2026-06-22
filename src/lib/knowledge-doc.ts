import { KnowledgeDocCategory, type KnowledgeDoc } from "@prisma/client";
import { prisma } from "@/lib/db";
import { deleteKnowledgeDocChunks, syncKnowledgeDocChunks } from "@/lib/knowledge-chunk";

export const KNOWLEDGE_DOC_CATEGORIES = [
  "product",
  "opportunity",
  "faq",
  "disclaimer",
  "rebuttal",
] as const satisfies readonly KnowledgeDocCategory[];

export type KnowledgeDocCategoryValue = (typeof KNOWLEDGE_DOC_CATEGORIES)[number];

export const KNOWLEDGE_DOC_MAX_BYTES = 256 * 1024;
export const KNOWLEDGE_DOC_MAX_TITLE_LENGTH = 200;
export const KNOWLEDGE_DOC_MAX_SOURCE_LENGTH = 260;

const SUPPORTED_EXTENSIONS = [".txt", ".md"] as const;

export type KnowledgeDocSummary = {
  id: string;
  title: string;
  category: KnowledgeDocCategory;
  source: string;
  contentLength: number;
  indexedChunkCount: number;
  createdAt: string;
  updatedAt: string;
};

export type KnowledgeDocDetail = KnowledgeDocSummary & {
  content: string;
};

export type CreateKnowledgeDocInput = {
  title: string;
  category: string;
  content: string;
  source?: string;
};

export type UpdateKnowledgeDocInput = {
  title?: string;
  category?: string;
  content?: string;
  source?: string;
};

export type KnowledgeDocValidationError = {
  code:
    | "invalid_category"
    | "invalid_title"
    | "invalid_content"
    | "invalid_source"
    | "unsupported_file_type"
    | "file_too_large"
    | "invalid_file";
  message: string;
};

export function isKnowledgeDocCategory(value: string): value is KnowledgeDocCategoryValue {
  return (KNOWLEDGE_DOC_CATEGORIES as readonly string[]).includes(value);
}

export function normalizeKnowledgeDocCategory(value: string): KnowledgeDocCategoryValue | null {
  const normalized = value.trim().toLowerCase();
  return isKnowledgeDocCategory(normalized) ? normalized : null;
}

export function getSupportedKnowledgeFileExtension(filename: string): ".txt" | ".md" | null {
  const lower = filename.trim().toLowerCase();
  const dotIndex = lower.lastIndexOf(".");
  if (dotIndex === -1) return null;

  const extension = lower.slice(dotIndex);
  return SUPPORTED_EXTENSIONS.includes(extension as ".txt" | ".md")
    ? (extension as ".txt" | ".md")
    : null;
}

export function sanitizeKnowledgeContent(raw: string): string {
  const withoutBom = raw.replace(/^\uFEFF/, "");
  const withoutNullBytes = withoutBom.replace(/\0/g, "");
  return withoutNulllineEndings(withoutNullBytes).trimEnd();
}

function withoutNulllineEndings(value: string): string {
  return value.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function validateKnowledgeContent(content: string): KnowledgeDocValidationError | null {
  if (!content.trim()) {
    return { code: "invalid_content", message: "Content is required" };
  }

  const bytes = Buffer.byteLength(content, "utf8");
  if (bytes > KNOWLEDGE_DOC_MAX_BYTES) {
    return {
      code: "file_too_large",
      message: `Content exceeds ${KNOWLEDGE_DOC_MAX_BYTES} bytes`,
    };
  }

  return null;
}

export function validateKnowledgeTitle(title: string): KnowledgeDocValidationError | null {
  const trimmed = title.trim();
  if (!trimmed) {
    return { code: "invalid_title", message: "Title is required" };
  }

  if (trimmed.length > KNOWLEDGE_DOC_MAX_TITLE_LENGTH) {
    return {
      code: "invalid_title",
      message: `Title exceeds ${KNOWLEDGE_DOC_MAX_TITLE_LENGTH} characters`,
    };
  }

  return null;
}

export function validateKnowledgeSource(source: string): KnowledgeDocValidationError | null {
  const trimmed = source.trim();
  if (!trimmed) {
    return { code: "invalid_source", message: "Source is required" };
  }

  if (trimmed.length > KNOWLEDGE_DOC_MAX_SOURCE_LENGTH) {
    return {
      code: "invalid_source",
      message: `Source exceeds ${KNOWLEDGE_DOC_MAX_SOURCE_LENGTH} characters`,
    };
  }

  return null;
}

export function validateKnowledgeUploadFile(input: {
  filename: string;
  bytes: Buffer;
}): KnowledgeDocValidationError | null {
  const extension = getSupportedKnowledgeFileExtension(input.filename);
  if (!extension) {
    return {
      code: "unsupported_file_type",
      message: "Only .txt and .md files are supported",
    };
  }

  if (input.bytes.length === 0) {
    return { code: "invalid_file", message: "Uploaded file is empty" };
  }

  if (input.bytes.length > KNOWLEDGE_DOC_MAX_BYTES) {
    return {
      code: "file_too_large",
      message: `File exceeds ${KNOWLEDGE_DOC_MAX_BYTES} bytes`,
    };
  }

  return null;
}

export function titleFromFilename(filename: string): string {
  const basename = filename.trim().split(/[/\\]/).pop() ?? filename.trim();
  const extension = getSupportedKnowledgeFileExtension(basename);
  if (!extension) return basename;

  return basename.slice(0, -extension.length).trim() || basename;
}

export function validateCreateKnowledgeDocInput(
  input: CreateKnowledgeDocInput,
): KnowledgeDocValidationError | null {
  const category = normalizeKnowledgeDocCategory(input.category);
  if (!category) {
    return { code: "invalid_category", message: "Invalid knowledge category" };
  }

  const titleError = validateKnowledgeTitle(input.title);
  if (titleError) return titleError;

  const sanitized = sanitizeKnowledgeContent(input.content);
  const contentError = validateKnowledgeContent(sanitized);
  if (contentError) return contentError;

  const sourceError = validateKnowledgeSource(input.source ?? "manual-entry");
  if (sourceError) return sourceError;

  return null;
}

export function toKnowledgeDocSummary(
  doc: KnowledgeDoc & { _count?: { chunks: number } },
): KnowledgeDocSummary {
  return {
    id: doc.id,
    title: doc.title,
    category: doc.category,
    source: doc.source,
    contentLength: doc.content.length,
    indexedChunkCount: doc._count?.chunks ?? 0,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toKnowledgeDocDetail(doc: KnowledgeDoc): KnowledgeDocDetail {
  return {
    ...toKnowledgeDocSummary(doc),
    content: doc.content,
  };
}

export async function listKnowledgeDocs(category?: string) {
  const normalizedCategory = category ? normalizeKnowledgeDocCategory(category) : null;
  if (category && !normalizedCategory) {
    return { error: "Invalid knowledge category" as const };
  }

  const docs = await prisma.knowledgeDoc.findMany({
    where: normalizedCategory ? { category: normalizedCategory } : undefined,
    orderBy: [{ updatedAt: "desc" }, { title: "asc" }],
    include: {
      _count: {
        select: {
          chunks: { where: { embeddedAt: { not: null } } },
        },
      },
    },
  });

  return { docs: docs.map(toKnowledgeDocSummary) };
}

export async function getKnowledgeDocById(id: string) {
  const doc = await prisma.knowledgeDoc.findUnique({ where: { id } });
  return doc ? toKnowledgeDocDetail(doc) : null;
}

export async function createKnowledgeDoc(input: CreateKnowledgeDocInput) {
  const validationError = validateCreateKnowledgeDocInput(input);
  if (validationError) {
    return { error: validationError.message, code: validationError.code };
  }

  const category = normalizeKnowledgeDocCategory(input.category)!;
  const doc = await prisma.knowledgeDoc.create({
    data: {
      title: input.title.trim(),
      category,
      content: sanitizeKnowledgeContent(input.content),
      source: (input.source ?? "manual-entry").trim(),
    },
  });

  const embedding = await syncKnowledgeDocChunks(doc.id);

  return {
    doc: toKnowledgeDocDetail(doc),
    embedding,
  };
}

export async function updateKnowledgeDoc(id: string, input: UpdateKnowledgeDocInput) {
  const existing = await prisma.knowledgeDoc.findUnique({ where: { id } });
  if (!existing) return null;

  const nextTitle = input.title ?? existing.title;
  const nextCategory = input.category ?? existing.category;
  const nextContent = input.content ?? existing.content;
  const nextSource = input.source ?? existing.source;

  const validationError = validateCreateKnowledgeDocInput({
    title: nextTitle,
    category: nextCategory,
    content: nextContent,
    source: nextSource,
  });
  if (validationError) {
    return { error: validationError.message, code: validationError.code };
  }

  const doc = await prisma.knowledgeDoc.update({
    where: { id },
    data: {
      title: nextTitle.trim(),
      category: normalizeKnowledgeDocCategory(nextCategory)!,
      content: sanitizeKnowledgeContent(nextContent),
      source: nextSource.trim(),
    },
  });

  const embedding = await syncKnowledgeDocChunks(doc.id);

  return {
    doc: toKnowledgeDocDetail(doc),
    embedding,
  };
}

export async function deleteKnowledgeDoc(id: string) {
  const existing = await prisma.knowledgeDoc.findUnique({ where: { id } });
  if (!existing) return false;

  await deleteKnowledgeDocChunks(id);
  await prisma.knowledgeDoc.delete({ where: { id } });
  return true;
}

export async function createKnowledgeDocFromUpload(input: {
  filename: string;
  bytes: Buffer;
  category: string;
  title?: string;
}) {
  const fileError = validateKnowledgeUploadFile({
    filename: input.filename,
    bytes: input.bytes,
  });
  if (fileError) {
    return { error: fileError.message, code: fileError.code };
  }

  const rawContent = input.bytes.toString("utf8");
  const content = sanitizeKnowledgeContent(rawContent);
  const title = input.title?.trim() || titleFromFilename(input.filename);

  return createKnowledgeDoc({
    title,
    category: input.category,
    content,
    source: input.filename.trim(),
  });
}

export async function upsertKnowledgeDocFromSource(input: {
  title: string;
  category: string;
  content: string;
  source: string;
}) {
  const source = input.source.trim();
  const existing = await prisma.knowledgeDoc.findFirst({ where: { source } });

  if (existing) {
    const result = await updateKnowledgeDoc(existing.id, {
      title: input.title,
      category: input.category,
      content: input.content,
      source,
    });

    if (!result || "error" in result) {
      return result ?? { error: "Knowledge doc not found", code: "invalid_content" as const };
    }

    return { doc: result.doc, embedding: result.embedding, created: false as const };
  }

  const result = await createKnowledgeDoc({
    title: input.title,
    category: input.category,
    content: input.content,
    source,
  });

  if ("error" in result) return result;

  return { doc: result.doc, embedding: result.embedding, created: true as const };
}
