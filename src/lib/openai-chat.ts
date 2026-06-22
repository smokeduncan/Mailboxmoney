import { env, isOpenAiConfigured } from "@/lib/env";

export const CHAT_MODEL = "gpt-4o-mini";

export type ChatCompletionRole = "system" | "user" | "assistant";

export type ChatCompletionMessage = {
  role: ChatCompletionRole;
  content: string;
};

export type ChatCompletionInput = {
  messages: ChatCompletionMessage[];
};

export type ChatCompletionProvider = (
  input: ChatCompletionInput,
) => Promise<string | null> | AsyncGenerator<string, string | null>;

let chatCompletionProviderOverride: ChatCompletionProvider | null = null;

export function setChatCompletionProviderForTests(provider: ChatCompletionProvider | null) {
  chatCompletionProviderOverride = provider;
}

function parseSseDelta(line: string): string | null {
  if (!line.startsWith("data: ")) return null;
  const payload = line.slice(6).trim();
  if (payload === "[DONE]") return null;

  try {
    const json = JSON.parse(payload) as {
      choices?: Array<{ delta?: { content?: string } }>;
    };
    return json.choices?.[0]?.delta?.content ?? null;
  } catch {
    return null;
  }
}

async function* streamOpenAiChatCompletion(input: ChatCompletionInput): AsyncGenerator<string, string | null> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.openaiApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages: input.messages,
      stream: true,
      temperature: 0.3,
    }),
  });

  if (!response.ok || !response.body) {
    return null;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const delta = parseSseDelta(line.trim());
      if (!delta) continue;
      content += delta;
      yield delta;
    }
  }

  return content.trim() || null;
}

async function completeOpenAiChat(input: ChatCompletionInput): Promise<string | null> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.openaiApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages: input.messages,
      stream: false,
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    return null;
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  return json.choices?.[0]?.message?.content?.trim() ?? null;
}

export function isChatCompletionAvailable(): boolean {
  return chatCompletionProviderOverride !== null || isOpenAiConfigured();
}

export async function completeChat(input: ChatCompletionInput): Promise<string | null> {
  if (chatCompletionProviderOverride) {
    const result = chatCompletionProviderOverride(input);
    if (result instanceof Promise) {
      return result;
    }

    let content = "";
    for await (const token of result) {
      content += token;
    }
    return content.trim() || null;
  }

  if (!isOpenAiConfigured()) {
    return null;
  }

  try {
    return await completeOpenAiChat(input);
  } catch {
    return null;
  }
}

export async function* streamChat(input: ChatCompletionInput): AsyncGenerator<string, string | null> {
  if (chatCompletionProviderOverride) {
    const result = chatCompletionProviderOverride(input);
    if (result instanceof Promise) {
      const content = await result;
      if (!content) return null;
      yield content;
      return content;
    }

    let content = "";
    for await (const token of result) {
      content += token;
      yield token;
    }
    return content.trim() || null;
  }

  if (!isOpenAiConfigured()) {
    return null;
  }

  try {
    return yield* streamOpenAiChatCompletion(input);
  } catch {
    return null;
  }
}
