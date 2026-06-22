import { env, isOpenAiConfigured } from "@/lib/env";

export const EMBEDDING_MODEL = "text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;

export type EmbeddingProvider = (texts: string[]) => Promise<number[][] | null>;

let embeddingProviderOverride: EmbeddingProvider | null = null;

export function setEmbeddingProviderForTests(provider: EmbeddingProvider | null) {
  embeddingProviderOverride = provider;
}

export function toPgVector(values: number[]): string {
  return `[${values.join(",")}]`;
}

export async function embedTexts(texts: string[]): Promise<number[][] | null> {
  if (texts.length === 0) return [];

  if (embeddingProviderOverride) {
    return embeddingProviderOverride(texts);
  }

  if (!isOpenAiConfigured()) {
    return null;
  }

  try {
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: texts,
      }),
    });

    if (!response.ok) {
      return null;
    }

    const json = (await response.json()) as {
      data?: Array<{ index: number; embedding: number[] }>;
    };

    if (!json.data || json.data.length !== texts.length) {
      return null;
    }

    return json.data
      .sort((left, right) => left.index - right.index)
      .map((item) => item.embedding);
  } catch {
    return null;
  }
}
