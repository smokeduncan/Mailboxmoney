import { isDatabaseConfigured } from "@/lib/env";
import {
  finalizeFunnelChatStream,
  prepareFunnelChatStream,
  resumeFunnelChatSession,
  sendFunnelChatMessage,
  startFunnelChatSession,
  streamGroundedChatTurn,
  type GroundedChatTurnResult,
} from "@/lib/funnel-chat";
import { normalizeRepSlug } from "@/lib/rep";

type ChatAction = "start" | "resume" | "message";

type ChatRequestBody = {
  action?: ChatAction;
  repSlug?: string;
  sessionId?: string;
  message?: string;
  stream?: boolean;
};

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status });
}

function parseAction(body: ChatRequestBody): ChatAction {
  if (body.action === "start" || body.action === "resume" || body.action === "message") {
    return body.action;
  }

  if (body.sessionId && body.message) return "message";
  if (body.sessionId) return "resume";
  return "start";
}

function sseChunk(payload: unknown) {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const repSlug = normalizeRepSlug(body.repSlug ?? "");
  if (!repSlug) {
    return jsonResponse({ error: "repSlug is required" }, 400);
  }

  const action = parseAction(body);

  if (action === "start") {
    const session = await startFunnelChatSession(repSlug);
    if (!session) {
      return jsonResponse({ error: "Rep not found" }, 404);
    }
    return jsonResponse(session);
  }

  const sessionId = body.sessionId?.trim();
  if (!sessionId) {
    return jsonResponse({ error: "sessionId is required" }, 400);
  }

  if (action === "resume") {
    const session = await resumeFunnelChatSession(sessionId, repSlug);
    if (!session) {
      return jsonResponse({ error: "Session not found" }, 404);
    }
    return jsonResponse(session);
  }

  const message = body.message?.trim();
  if (!message) {
    return jsonResponse({ error: "message is required" }, 400);
  }

  if (body.stream) {
    const prepared = await prepareFunnelChatStream(sessionId, repSlug, message);
    if (!prepared) {
      return jsonResponse({ error: "Session not found" }, 404);
    }

    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        try {
          let turn: GroundedChatTurnResult | null = null;

          for await (const event of streamGroundedChatTurn({
            repDisplayName: prepared.repDisplayName,
            userMessage: prepared.userMessage,
            history: prepared.history,
          })) {
            if (event.type === "token") {
              controller.enqueue(encoder.encode(sseChunk(event)));
              continue;
            }

            turn = event.result;
          }

          if (!turn) {
            throw new Error("Chat stream ended without a result");
          }

          const session = await finalizeFunnelChatStream(sessionId, repSlug, turn);
          controller.enqueue(
            encoder.encode(
              sseChunk({
                type: "complete",
                session,
                mode: turn.mode,
              }),
            ),
          );
        } catch (error) {
          controller.enqueue(
            encoder.encode(
              sseChunk({
                type: "error",
                error: error instanceof Error ? error.message : "Chat stream failed",
              }),
            ),
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  }

  const session = await sendFunnelChatMessage(sessionId, repSlug, message);
  if (!session) {
    return jsonResponse({ error: "Session not found" }, 404);
  }

  return jsonResponse(session);
}
