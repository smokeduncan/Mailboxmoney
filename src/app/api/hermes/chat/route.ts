import { isDatabaseConfigured, isHermesConfigured } from "@/lib/env";
import { requireDashboardApiSession, jsonResponse } from "@/lib/dashboard/api";
import { logHermesChatEvent } from "@/lib/hermes/audit";
import { getHermesAuthorizationForRep } from "@/lib/hermes/authorization";
import {
  buildHermesOperatorInstructions,
  checkHermesHealth,
  startHermesRun,
  streamHermesRunEvents,
  type HermesRunEvent,
} from "@/lib/hermes/client";
import { evaluateHermesAction } from "@/lib/hermes/policy";

type HermesChatRequestBody = {
  message?: string;
  sessionId?: string;
  stream?: boolean;
};

function sseChunk(payload: unknown) {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

function buildSessionIds(repSlug: string, ownerUserId: string, sessionId?: string) {
  const normalized = sessionId?.trim();
  const sessionKey = `rankhackers:${ownerUserId}`;
  const hermesSessionId = normalized || `rankhackers-${repSlug}`;

  return { sessionKey, hermesSessionId };
}

function isHermesEvent<TEvent extends HermesRunEvent["event"]>(
  event: HermesRunEvent,
  eventName: TEvent,
): event is Extract<HermesRunEvent, { event: TEvent }> {
  return event.event === eventName;
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return jsonResponse({ error: "Database not configured" }, 503);
  }

  if (!isHermesConfigured()) {
    return jsonResponse({ error: "Hermes gateway not configured" }, 503);
  }

  const auth = await requireDashboardApiSession();
  if (!auth.session) return auth.response;

  let body: HermesChatRequestBody;
  try {
    body = (await request.json()) as HermesChatRequestBody;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const message = body.message?.trim();
  if (!message) {
    return jsonResponse({ error: "message is required" }, 400);
  }

  const authz = await getHermesAuthorizationForRep(auth.session.repSlug);
  if (!authz) {
    return jsonResponse({ error: "Hermes owner not found" }, 404);
  }

  const manifest = authz.manifest;
  const { sessionKey, hermesSessionId } = buildSessionIds(
    auth.session.repSlug,
    manifest.ownerUserId,
    body.sessionId,
  );

  await logHermesChatEvent({
    ownerUserId: manifest.ownerUserId,
    actor: auth.session.displayName,
    repSlug: auth.session.repSlug,
    eventType: "chat.user_message",
    sessionId: hermesSessionId,
    messageSummary: message,
  });

  const chatPolicy = evaluateHermesAction(manifest, "content.draft", {
    context: { mode: "draft" },
  });
  if (chatPolicy.decision === "blocked" || manifest.isRevoked || !manifest.executionEnabled) {
    const error = manifest.isRevoked
      ? "Hermes execution is revoked for this organization"
      : "Hermes chat is not enabled for this organization";
    await logHermesChatEvent({
      ownerUserId: manifest.ownerUserId,
      actor: auth.session.displayName,
      repSlug: auth.session.repSlug,
      eventType: "chat.error",
      sessionId: hermesSessionId,
      errorSummary: error,
    });
    return jsonResponse(
      {
        error,
      },
      403,
    );
  }

  const gatewayHealthy = await checkHermesHealth();
  if (!gatewayHealthy) {
    const error = "Hermes gateway is unreachable. Start it with npm run hermes:gateway";
    await logHermesChatEvent({
      ownerUserId: manifest.ownerUserId,
      actor: auth.session.displayName,
      repSlug: auth.session.repSlug,
      eventType: "chat.error",
      sessionId: hermesSessionId,
      errorSummary: error,
    });
    return jsonResponse(
      {
        error,
      },
      503,
    );
  }

  let runId: string;
  let resolvedSessionId: string;

  try {
    const started = await startHermesRun({
      input: message,
      sessionId: hermesSessionId,
      sessionKey,
      instructions: buildHermesOperatorInstructions({
        repSlug: auth.session.repSlug,
        displayName: auth.session.displayName,
        ownerUserId: manifest.ownerUserId,
        executionEnabled: manifest.executionEnabled,
      }),
    });

    runId = started.runId;
    resolvedSessionId = started.sessionId;
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Hermes run failed";
    await logHermesChatEvent({
      ownerUserId: manifest.ownerUserId,
      actor: auth.session.displayName,
      repSlug: auth.session.repSlug,
      eventType: "chat.error",
      sessionId: hermesSessionId,
      errorSummary: detail,
    });
    return jsonResponse({ error: detail }, 502);
  }

  if (body.stream === false) {
    let output = "";

    try {
      for await (const event of streamHermesRunEvents(runId, sessionKey)) {
        if (isHermesEvent(event, "message.delta")) {
          output += event.delta;
        }
        if (isHermesEvent(event, "approval.request")) {
          await logHermesChatEvent({
            ownerUserId: manifest.ownerUserId,
            actor: auth.session.displayName,
            repSlug: auth.session.repSlug,
            eventType: "chat.approval_requested",
            sessionId: resolvedSessionId,
            runId,
            approvalSummary: event.summary ?? "Hermes requested owner approval during chat.",
          });
        }
        if (isHermesEvent(event, "run.completed")) {
          output = event.output || output;
          break;
        }
        if (isHermesEvent(event, "run.failed")) {
          await logHermesChatEvent({
            ownerUserId: manifest.ownerUserId,
            actor: auth.session.displayName,
            repSlug: auth.session.repSlug,
            eventType: "chat.error",
            sessionId: resolvedSessionId,
            runId,
            errorSummary: event.error,
          });
          return jsonResponse({ error: event.error }, 502);
        }
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Hermes stream failed";
      await logHermesChatEvent({
        ownerUserId: manifest.ownerUserId,
        actor: auth.session.displayName,
        repSlug: auth.session.repSlug,
        eventType: "chat.error",
        sessionId: resolvedSessionId,
        runId,
        errorSummary: detail,
      });
      return jsonResponse({ error: detail }, 502);
    }

    await logHermesChatEvent({
      ownerUserId: manifest.ownerUserId,
      actor: auth.session.displayName,
      repSlug: auth.session.repSlug,
      eventType: "chat.assistant_message",
      sessionId: resolvedSessionId,
      runId,
      provider: "hermes",
      messageSummary: output,
    });

    return jsonResponse({
      runId,
      sessionId: resolvedSessionId,
      message: output,
    });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();

      const push = (payload: unknown) => {
        controller.enqueue(encoder.encode(sseChunk(payload)));
      };

      try {
        push({ type: "started", runId, sessionId: resolvedSessionId });

        let output = "";

        for await (const event of streamHermesRunEvents(runId, sessionKey)) {
          if (isHermesEvent(event, "message.delta")) {
            output += event.delta;
            push({ type: "token", value: event.delta });
          }

          if (isHermesEvent(event, "approval.request")) {
            await logHermesChatEvent({
              ownerUserId: manifest.ownerUserId,
              actor: auth.session.displayName,
              repSlug: auth.session.repSlug,
              eventType: "chat.approval_requested",
              sessionId: resolvedSessionId,
              runId,
              approvalSummary: event.summary ?? "Hermes requested owner approval during chat.",
            });
            push({
              type: "approval",
              message:
                event.summary ??
                "Hermes is waiting for owner approval before continuing this action.",
            });
          }

          if (isHermesEvent(event, "run.completed")) {
            output = event.output || output;
            await logHermesChatEvent({
              ownerUserId: manifest.ownerUserId,
              actor: auth.session.displayName,
              repSlug: auth.session.repSlug,
              eventType: "chat.assistant_message",
              sessionId: resolvedSessionId,
              runId,
              provider: "hermes",
              messageSummary: output,
            });
            push({
              type: "complete",
              runId,
              sessionId: resolvedSessionId,
              message: output,
            });
            break;
          }

          if (isHermesEvent(event, "run.failed")) {
            await logHermesChatEvent({
              ownerUserId: manifest.ownerUserId,
              actor: auth.session.displayName,
              repSlug: auth.session.repSlug,
              eventType: "chat.error",
              sessionId: resolvedSessionId,
              runId,
              errorSummary: event.error,
            });
            push({ type: "error", error: event.error });
            break;
          }
        }
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Hermes stream failed";
        await logHermesChatEvent({
          ownerUserId: manifest.ownerUserId,
          actor: auth.session.displayName,
          repSlug: auth.session.repSlug,
          eventType: "chat.error",
          sessionId: resolvedSessionId,
          runId,
          errorSummary: detail,
        });
        push({ type: "error", error: detail });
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
