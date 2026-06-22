import { prisma } from "@/lib/db";
import { intentToSuggestedConversion } from "@/lib/conversion-routing";
import { routeIntentConversion } from "@/lib/conversions";
import { buildOpeningMessage } from "@/lib/chat-responder";
import { syncLeadProfileFromSession } from "@/lib/crm/sync";
import {
  produceGroundedChatTurn,
  streamGroundedChatTurn,
  type ChatHistoryMessage,
  type GroundedChatStreamEvent,
  type GroundedChatTurnResult,
} from "@/lib/grounded-chat";
import { getRepBySlug } from "@/lib/rep";
import type { ConversionType } from "@prisma/client";

export type ChatMessageView = {
  id: string;
  role: "assistant" | "user";
  content: string;
  createdAt: string;
};

export type FunnelChatSessionView = {
  sessionId: string;
  repSlug: string;
  intent: string | null;
  suggestedConversion: ConversionType | null;
  messages: ChatMessageView[];
};

function mapMessage(message: { id: string; role: string; content: string; createdAt: Date }): ChatMessageView {
  return {
    id: message.id,
    role: message.role === "user" ? "user" : "assistant",
    content: message.content,
    createdAt: message.createdAt.toISOString(),
  };
}

async function loadSessionView(sessionId: string, repSlug: string): Promise<FunnelChatSessionView | null> {
  const session = await prisma.funnelSession.findUnique({
    where: { id: sessionId },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      repProfile: { select: { slug: true } },
    },
  });

  if (!session || session.repProfile.slug !== repSlug) {
    return null;
  }

  return {
    sessionId: session.id,
    repSlug: session.repProfile.slug,
    intent: session.intent,
    suggestedConversion: intentToSuggestedConversion(session.intent),
    messages: session.messages.map(mapMessage),
  };
}

function toChatHistory(messages: ChatMessageView[]): ChatHistoryMessage[] {
  return messages.map((message) => ({
    role: message.role,
    content: message.content,
  }));
}

async function validateChatTurn(sessionId: string, repSlug: string, content: string) {
  const trimmed = content.trim();
  if (!trimmed) return null;

  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const session = await prisma.funnelSession.findUnique({
    where: { id: sessionId },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      repProfile: { select: { slug: true } },
    },
  });

  if (!session || session.repProfile.slug !== repSlug || session.repProfileId !== rep.id) {
    return null;
  }

  return { rep, session, trimmed };
}

async function persistAssistantTurn(
  sessionId: string,
  repSlug: string,
  result: GroundedChatTurnResult,
): Promise<FunnelChatSessionView | null> {
  await prisma.$transaction([
    prisma.message.create({
      data: { sessionId, role: "assistant", content: result.content },
    }),
    prisma.funnelSession.update({
      where: { id: sessionId },
      data: { intent: result.intent },
    }),
  ]);

  await routeIntentConversion(sessionId, repSlug, result.intent);
  await syncLeadProfileFromSession(sessionId, `chat:${repSlug}`);
  return loadSessionView(sessionId, repSlug);
}

/** Start a new funnel chat session for a rep slug. */
export async function startFunnelChatSession(repSlug: string): Promise<FunnelChatSessionView | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const openingContent = buildOpeningMessage(rep.displayName);

  const session = await prisma.funnelSession.create({
    data: {
      repProfileId: rep.id,
      status: "active",
      messages: {
        create: {
          role: "assistant",
          content: openingContent,
        },
      },
    },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      repProfile: { select: { slug: true } },
    },
  });

  return {
    sessionId: session.id,
    repSlug: session.repProfile.slug,
    intent: session.intent,
    suggestedConversion: intentToSuggestedConversion(session.intent),
    messages: session.messages.map(mapMessage),
  };
}

/** Resume an existing session when the prospect returns to the funnel. */
export async function resumeFunnelChatSession(
  sessionId: string,
  repSlug: string,
): Promise<FunnelChatSessionView | null> {
  return loadSessionView(sessionId, repSlug);
}

/** Append a prospect message and return the grounded assistant reply. */
export async function sendFunnelChatMessage(
  sessionId: string,
  repSlug: string,
  content: string,
): Promise<FunnelChatSessionView | null> {
  const validated = await validateChatTurn(sessionId, repSlug, content);
  if (!validated) return null;

  const { rep, session, trimmed } = validated;

  await prisma.message.create({
    data: { sessionId, role: "user", content: trimmed },
  });

  const result = await produceGroundedChatTurn({
    repDisplayName: rep.displayName,
    userMessage: trimmed,
    history: toChatHistory(session.messages.map(mapMessage)),
  });

  return persistAssistantTurn(sessionId, repSlug, result);
}

export async function prepareFunnelChatStream(
  sessionId: string,
  repSlug: string,
  content: string,
): Promise<{
  repDisplayName: string;
  userMessage: string;
  history: ChatHistoryMessage[];
} | null> {
  const validated = await validateChatTurn(sessionId, repSlug, content);
  if (!validated) return null;

  const { rep, session, trimmed } = validated;

  await prisma.message.create({
    data: { sessionId, role: "user", content: trimmed },
  });

  return {
    repDisplayName: rep.displayName,
    userMessage: trimmed,
    history: toChatHistory(session.messages.map(mapMessage)),
  };
}

export async function finalizeFunnelChatStream(
  sessionId: string,
  repSlug: string,
  result: GroundedChatTurnResult,
): Promise<FunnelChatSessionView | null> {
  return persistAssistantTurn(sessionId, repSlug, result);
}

export { streamGroundedChatTurn };
export type { GroundedChatStreamEvent, GroundedChatTurnResult };
