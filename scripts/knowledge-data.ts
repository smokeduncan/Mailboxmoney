import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";
import { KNOWLEDGE_DOC_CATEGORIES, titleFromFilename, upsertKnowledgeDocFromSource } from "../src/lib/knowledge-doc";
import { syncAllKnowledgeEmbeddings } from "../src/lib/knowledge-chunk";
import { retrieveContext } from "../src/lib/rag";
import { isOpenAiConfigured } from "../src/lib/env";
import { prisma } from "../src/lib/db";

function loadEnvFile(filePath: string) {
  if (!existsSync(filePath)) return;
  for (const line of readFileSync(filePath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvFile(resolve(process.cwd(), ".env"));
loadEnvFile(resolve(process.cwd(), ".env.local"));

const KNOWLEDGE_ROOT = resolve(process.cwd(), "data/knowledge");
const SUPPORTED_EXTENSIONS = new Set([".md", ".txt"]);

function listKnowledgeFiles(root: string): string[] {
  if (!existsSync(root)) return [];

  const files: string[] = [];
  for (const entry of readdirSync(root)) {
    const fullPath = join(root, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      files.push(...listKnowledgeFiles(fullPath));
      continue;
    }

    const extension = extname(entry).toLowerCase();
    if (entry === "README.md" || !SUPPORTED_EXTENSIONS.has(extension)) continue;
    files.push(fullPath);
  }

  return files.sort();
}

function categoryFromPath(filePath: string): (typeof KNOWLEDGE_DOC_CATEGORIES)[number] | null {
  const relativePath = relative(KNOWLEDGE_ROOT, filePath).replace(/\\/g, "/");
  const topLevel = relativePath.split("/")[0]?.toLowerCase();
  if (topLevel && (KNOWLEDGE_DOC_CATEGORIES as readonly string[]).includes(topLevel)) {
    return topLevel as (typeof KNOWLEDGE_DOC_CATEGORIES)[number];
  }
  return null;
}

async function uploadKnowledgeFixtures() {
  const files = listKnowledgeFiles(KNOWLEDGE_ROOT);
  if (files.length === 0) {
    console.log(`No .md or .txt files found under ${KNOWLEDGE_ROOT}`);
    console.log("Add files under data/knowledge/{product|opportunity|faq|disclaimer|rebuttal}/");
    return;
  }

  let created = 0;
  let updated = 0;
  let failed = 0;

  for (const filePath of files) {
    const category = categoryFromPath(filePath);
    if (!category) {
      console.log(`SKIP ${relative(KNOWLEDGE_ROOT, filePath)} — place files under a category folder`);
      failed += 1;
      continue;
    }

    const relativeSource = relative(KNOWLEDGE_ROOT, filePath).replace(/\\/g, "/");
    const filename = basename(filePath);
    const content = readFileSync(filePath, "utf8");
    const result = await upsertKnowledgeDocFromSource({
      title: titleFromFilename(filename),
      category,
      content,
      source: `data/knowledge/${relativeSource}`,
    });

    if ("error" in result) {
      console.log(`FAIL ${relativeSource} — ${result.error}`);
      failed += 1;
      continue;
    }

    const embedStatus = result.embedding.ok
      ? `${result.embedding.chunkCount} chunk(s) embedded`
      : result.embedding.error;

    if ("created" in result && result.created) {
      created += 1;
      console.log(`CREATE ${relativeSource} — ${embedStatus}`);
    } else {
      updated += 1;
      console.log(`UPDATE ${relativeSource} — ${embedStatus}`);
    }
  }

  console.log(`Upload complete: ${created} created, ${updated} updated, ${failed} failed`);
}

async function syncEmbeddings() {
  const results = await syncAllKnowledgeEmbeddings();
  if (results.length === 0) {
    console.log("No knowledge docs to sync.");
    return;
  }

  for (const result of results) {
    const status = result.ok ? `${result.chunkCount} chunk(s)` : result.error;
    console.log(`${result.title}: ${status}`);
  }
}

async function smokeRetrieval() {
  const result = await retrieveContext("product ingredients and income disclaimer", 2);
  console.log(`Retrieval: ${result.ok ? "OK" : result.error ?? "fallback"}`);
  if (result.ok && result.chunks[0]) {
    console.log(`Top match: [${result.chunks[0].category}] ${result.chunks[0].docTitle}`);
  }
}

async function main() {
  const command = process.argv[2] ?? "upload";

  if (!isOpenAiConfigured()) {
    console.error("OPENAI_API_KEY is not configured.");
    process.exit(1);
  }

  if (command === "upload") {
    await uploadKnowledgeFixtures();
  } else if (command === "sync") {
    await syncEmbeddings();
  } else if (command === "verify") {
    await smokeRetrieval();
  } else {
    console.error("Usage: tsx scripts/knowledge-data.ts [upload|sync|verify]");
    process.exit(1);
  }

  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
