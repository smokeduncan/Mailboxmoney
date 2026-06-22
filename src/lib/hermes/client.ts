import { env } from "@/lib/env";

export type HermesRunStartResult = {
  runId: string;
  sessionId: string;
};

export type HermesRunEvent =
  | { event: "message.delta"; delta: string }
  | { event: "run.completed"; output: string }
  | { event: "run.failed"; error: string }
  | { event: "approval.request"; summary?: string }
  | { event: string; raw: Record<string, unknown> };

export type HermesRunRequest = {
  input: string;
  sessionId: string;
  sessionKey: string;
  instructions?: string;
};

type FetchLike = typeof fetch;

let fetchOverride: FetchLike | null = null;

export function setHermesFetchForTests(fetchFn: FetchLike | null) {
  fetchOverride = fetchFn;
}

function getFetch(): FetchLike {
  return fetchOverride ?? fetch;
}

function hermesBaseUrl(): string {
  return env.hermesApiUrl.replace(/\/+$/, "");
}

function hermesHeaders(sessionKey: string): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Hermes-Session-Key": sessionKey,
  };

  if (env.hermesApiKey) {
    headers.Authorization = `Bearer ${env.hermesApiKey}`;
  }

  return headers;
}

export async function checkHermesHealth(): Promise<boolean> {
  try {
    const response = await getFetch()(`${hermesBaseUrl()}/health`, {
      method: "GET",
      cache: "no-store",
    });
    if (!response.ok) return false;
    const body = (await response.json()) as { status?: string };
    return body.status === "ok";
  } catch {
    return false;
  }
}

export async function startHermesRun(request: HermesRunRequest): Promise<HermesRunStartResult> {
  const body: Record<string, unknown> = {
    input: request.input,
    session_id: request.sessionId,
  };

  if (request.instructions) {
    body.instructions = request.instructions;
  }

  const response = await getFetch()(`${hermesBaseUrl()}/v1/runs`, {
    method: "POST",
    headers: hermesHeaders(request.sessionKey),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(`Hermes run failed (${response.status}): ${errorBody || response.statusText}`);
  }

  const payload = (await response.json()) as { run_id?: string; session_id?: string };
  const runId = payload.run_id?.trim();
  if (!runId) {
    throw new Error("Hermes run response missing run_id");
  }

  return {
    runId,
    sessionId: payload.session_id?.trim() || request.sessionId,
  };
}

export function parseHermesRunEvent(raw: unknown): HermesRunEvent | null {
  if (!raw || typeof raw !== "object") return null;

  const record = raw as Record<string, unknown>;
  const event = typeof record.event === "string" ? record.event : "";

  if (event === "message.delta" && typeof record.delta === "string") {
    return { event, delta: record.delta };
  }

  if (event === "run.completed" && typeof record.output === "string") {
    return { event, output: record.output };
  }

  if (event === "run.failed") {
    const error =
      typeof record.error === "string" ? record.error : "Hermes run failed";
    return { event, error };
  }

  if (event === "approval.request") {
    const summary =
      typeof record.summary === "string"
        ? record.summary
        : typeof record.preview === "string"
          ? record.preview
          : undefined;
    return { event, summary };
  }

  return { event: event || "unknown", raw: record };
}

export async function* streamHermesRunEvents(
  runId: string,
  sessionKey: string,
): AsyncGenerator<HermesRunEvent> {
  const response = await getFetch()(`${hermesBaseUrl()}/v1/runs/${encodeURIComponent(runId)}/events`, {
    method: "GET",
    headers: hermesHeaders(sessionKey),
    cache: "no-store",
  });

  if (!response.ok || !response.body) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(`Hermes events failed (${response.status}): ${errorBody || response.statusText}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";

    for (const chunk of chunks) {
      const line = chunk
        .split("\n")
        .map((item) => item.trim())
        .find((item) => item.startsWith("data: "));

      if (!line) continue;

      try {
        const parsed = JSON.parse(line.slice(6)) as unknown;
        const event = parseHermesRunEvent(parsed);
        if (event) yield event;
      } catch {
        // Ignore malformed SSE chunks.
      }
    }
  }
}

export function buildHermesOperatorInstructions(input: {
  repSlug: string;
  displayName: string;
  ownerUserId: string;
  executionEnabled: boolean;
}): string {
  const cwd = env.hermesProjectCwd || process.cwd();

  return [
    "You are Hermes, the permissioned business operator for Rankhackers.io.",
    `Active dashboard rep: ${input.displayName} (${input.repSlug}).`,
    `Org owner user id: ${input.ownerUserId}.`,
    `Execution enabled: ${input.executionEnabled ? "yes" : "no"}.`,
    `Project workspace: ${cwd}.`,
    "Dashboard API (local): use env RANKHACKERS_DASHBOARD_URL, RANKHACKERS_DASHBOARD_ACCESS_TOKEN, RANKHACKERS_REP_SLUG.",
    "Send Authorization: Bearer <token> and X-Rep-Slug headers on /api/dashboard/* and /api/crm/* requests.",
    "Follow docs/agents/hermes.skill.md and the owner authorization manifest.",
    "Draft or recommend when uncertain. Never make unsupported income or product claims.",
    "Do not modify genealogy placement. Do not contact leads without consent.",
  ].join("\n");
}
