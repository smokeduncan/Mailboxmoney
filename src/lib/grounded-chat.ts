import { generatePlaceholderReply } from "@/lib/chat-responder";
import type { ChatIntent } from "@/lib/intent";
import { classifyIntent } from "@/lib/intent";
import { completeChat, isChatCompletionAvailable, streamChat, type ChatCompletionMessage } from "@/lib/openai-chat";
import { EMPTY_KNOWLEDGE_FALLBACK, retrieveContext } from "@/lib/rag";
import {
  formatRebuttalForPrompt,
  incrementRebuttalUsage,
  matchRebuttal,
  type RebuttalMatch,
} from "@/lib/rebuttal";

export const MAX_CHAT_HISTORY_MESSAGES = 8;

export type ChatHistoryMessage = {
  role: "user" | "assistant";
  content: string;
};

export type GroundedChatMode = "grounded" | "placeholder";

export type GroundedChatTurnResult = {
  content: string;
  intent: ChatIntent;
  mode: GroundedChatMode;
};

export type GroundedChatStreamEvent =
  | { type: "token"; value: string }
  | { type: "done"; result: GroundedChatTurnResult };

export function buildGroundedSystemPrompt(input: {
  repDisplayName: string;
  intent: ChatIntent;
  approvedContext: string;
  hasApprovedContext: boolean;
  matchedRebuttal?: RebuttalMatch | null;
}): string {
  const rep = input.repDisplayName.trim() || "your rep";

  const rules = [
    `You are Rank Assistant for ${rep}'s prospect funnel on Rankhackers.io.`,
    "Follow these rules strictly:",
    "- Answer using ONLY the APPROVED CONTEXT below.",
    "- When the context contains relevant material, summarize it clearly for the prospect. Do not refuse to answer if the context covers the topic.",
    "- Share product facts, documented research, ingredients, use cases, and rebuttals exactly as presented in the approved context.",
    "- Phrase health or performance information as documented product information from the uploaded sources — not as medical advice or guaranteed outcomes.",
    "- If the context only partially answers the question, share what is approved and say what is not covered in the uploaded docs.",
    "- If the context does not mention the topic at all, say you do not have approved information on that specific point and offer to help with a related topic from the context.",
    "- Never guarantee income, earnings, health outcomes, or product results.",
    "- Never invent facts beyond the approved context.",
    "- Keep replies concise (2-5 sentences unless the user asks for more detail).",
    `- Current intent tag: ${input.intent}. Route product vs business questions appropriately.`,
  ];

  if (input.matchedRebuttal) {
    rules.push(
      "- The user raised a matched objection. Follow the APPROVED REBUTTAL SCRIPT below closely.",
      "- You may lightly adapt tone for conversation, but do not embellish, add guarantees, or introduce facts beyond the script and approved context.",
      "- Do not contradict the compliance note on the rebuttal.",
    );
  }

  rules.push(
    input.hasApprovedContext
      ? "The approved context below is your only factual source. Use it."
      : `No approved context is available. ${EMPTY_KNOWLEDGE_FALLBACK}`,
    "",
    "APPROVED CONTEXT:",
    input.approvedContext,
  );

  if (input.matchedRebuttal) {
    rules.push("", formatRebuttalForPrompt(input.matchedRebuttal));
  }

  return rules.join("\n");
}

export function trimChatHistory(history: ChatHistoryMessage[]): ChatHistoryMessage[] {
  return history.slice(-MAX_CHAT_HISTORY_MESSAGES);
}

export function buildGroundedChatMessages(input: {
  repDisplayName: string;
  userMessage: string;
  history: ChatHistoryMessage[];
  intent: ChatIntent;
  approvedContext: string;
  hasApprovedContext: boolean;
  matchedRebuttal?: RebuttalMatch | null;
}): ChatCompletionMessage[] {
  const system = buildGroundedSystemPrompt({
    repDisplayName: input.repDisplayName,
    intent: input.intent,
    approvedContext: input.approvedContext,
    hasApprovedContext: input.hasApprovedContext,
    matchedRebuttal: input.matchedRebuttal,
  });

  const messages: ChatCompletionMessage[] = [{ role: "system", content: system }];

  for (const item of trimChatHistory(input.history)) {
    messages.push({ role: item.role, content: item.content });
  }

  messages.push({ role: "user", content: input.userMessage });
  return messages;
}

async function resolveChatSources(userMessage: string) {
  const [retrieval, rebuttalResult] = await Promise.all([
    retrieveContext(userMessage),
    matchRebuttal(userMessage),
  ]);

  const matchedRebuttal = rebuttalResult.matched ? rebuttalResult.rebuttal : null;
  const hasRagContext = retrieval.ok && retrieval.chunks.length > 0;
  const hasApprovedContext = hasRagContext || matchedRebuttal !== null;

  let approvedContext = retrieval.context;
  if (!hasRagContext && matchedRebuttal) {
    approvedContext = formatRebuttalForPrompt(matchedRebuttal);
  }

  return { matchedRebuttal, hasApprovedContext, approvedContext };
}

async function recordRebuttalUsage(matchedRebuttal: RebuttalMatch | null) {
  if (!matchedRebuttal) return;
  await incrementRebuttalUsage(matchedRebuttal.id);
}

export async function produceGroundedChatTurn(input: {
  repDisplayName: string;
  userMessage: string;
  history: ChatHistoryMessage[];
  intent?: ChatIntent;
}): Promise<GroundedChatTurnResult> {
  const intent = input.intent ?? classifyIntent(input.userMessage);
  const { matchedRebuttal, hasApprovedContext, approvedContext } = await resolveChatSources(input.userMessage);

  if (!hasApprovedContext || !isChatCompletionAvailable()) {
    if (matchedRebuttal) {
      await recordRebuttalUsage(matchedRebuttal);
      return { content: matchedRebuttal.script, intent, mode: "placeholder" };
    }

    const fallback = generatePlaceholderReply({
      repDisplayName: input.repDisplayName,
      userMessage: input.userMessage,
      intent,
    });
    return { content: fallback.content, intent, mode: "placeholder" };
  }

  const messages = buildGroundedChatMessages({
    repDisplayName: input.repDisplayName,
    userMessage: input.userMessage,
    history: input.history,
    intent,
    approvedContext,
    hasApprovedContext: true,
    matchedRebuttal,
  });

  const content = await completeChat({ messages });
  if (!content) {
    if (matchedRebuttal) {
      await recordRebuttalUsage(matchedRebuttal);
      return { content: matchedRebuttal.script, intent, mode: "placeholder" };
    }

    const fallback = generatePlaceholderReply({
      repDisplayName: input.repDisplayName,
      userMessage: input.userMessage,
      intent,
    });
    return { content: fallback.content, intent, mode: "placeholder" };
  }

  await recordRebuttalUsage(matchedRebuttal);
  return { content, intent, mode: "grounded" };
}

export async function* streamGroundedChatTurn(input: {
  repDisplayName: string;
  userMessage: string;
  history: ChatHistoryMessage[];
  intent?: ChatIntent;
}): AsyncGenerator<GroundedChatStreamEvent, GroundedChatTurnResult> {
  const intent = input.intent ?? classifyIntent(input.userMessage);
  const { matchedRebuttal, hasApprovedContext, approvedContext } = await resolveChatSources(input.userMessage);

  if (!hasApprovedContext || !isChatCompletionAvailable()) {
    if (matchedRebuttal) {
      await recordRebuttalUsage(matchedRebuttal);
      yield { type: "token", value: matchedRebuttal.script };
      const result = { content: matchedRebuttal.script, intent, mode: "placeholder" as const };
      yield { type: "done", result };
      return result;
    }

    const fallback = generatePlaceholderReply({
      repDisplayName: input.repDisplayName,
      userMessage: input.userMessage,
      intent,
    });
    yield { type: "token", value: fallback.content };
    const result = { content: fallback.content, intent, mode: "placeholder" as const };
    yield { type: "done", result };
    return result;
  }

  const messages = buildGroundedChatMessages({
    repDisplayName: input.repDisplayName,
    userMessage: input.userMessage,
    history: input.history,
    intent,
    approvedContext,
    hasApprovedContext: true,
    matchedRebuttal,
  });

  const generator = streamChat({ messages });
  let content = "";

  while (true) {
    const next = await generator.next();
    if (next.done) {
      const finalContent = (next.value ?? content).trim();
      if (!finalContent) {
        if (matchedRebuttal) {
          await recordRebuttalUsage(matchedRebuttal);
          yield { type: "token", value: matchedRebuttal.script };
          const result = { content: matchedRebuttal.script, intent, mode: "placeholder" as const };
          yield { type: "done", result };
          return result;
        }

        const fallback = generatePlaceholderReply({
          repDisplayName: input.repDisplayName,
          userMessage: input.userMessage,
          intent,
        });
        yield { type: "token", value: fallback.content };
        const result = { content: fallback.content, intent, mode: "placeholder" as const };
        yield { type: "done", result };
        return result;
      }

      await recordRebuttalUsage(matchedRebuttal);
      const result = { content: finalContent, intent, mode: "grounded" as const };
      yield { type: "done", result };
      return result;
    }

    content += next.value;
    yield { type: "token", value: next.value };
  }
}
