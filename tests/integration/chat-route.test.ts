/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST } from "@/app/api/chat/route";
import { setChatCompletionProviderForTests } from "@/lib/openai-chat";
import { env } from "@/lib/env";
import { prisma } from "@/lib/db";

const hasDatabase = Boolean(env.databaseUrl);

describe.skipIf(!hasDatabase)("POST /api/chat", () => {
  beforeAll(() => {
    setChatCompletionProviderForTests(async () => {
      return "Thanks for asking. Results vary and there is no guarantee of income. I can only answer from approved knowledge.";
    });
  });

  afterAll(() => {
    setChatCompletionProviderForTests(null);
  });

  it("starts a session with opening assistant message", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", repSlug: "benjamin-smokovich" }),
      }),
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      sessionId: string;
      repSlug: string;
      messages: Array<{ role: string; content: string }>;
    };

    expect(json.repSlug).toBe("benjamin-smokovich");
    expect(json.messages).toHaveLength(1);
    expect(json.messages[0]?.role).toBe("assistant");
    expect(json.messages[0]?.content).toContain("Benjamin Smokovich");

    await prisma.funnelSession.delete({ where: { id: json.sessionId } });
  });

  it("persists prospect and assistant messages with rep context", async () => {
    const startResponse = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", repSlug: "sofia-r" }),
      }),
    );

    const started = (await startResponse.json()) as { sessionId: string };

    const messageResponse = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "message",
          repSlug: "sofia-r",
          sessionId: started.sessionId,
          message: "I want to join and build a team",
        }),
      }),
    );

    expect(messageResponse.status).toBe(200);

    const session = (await messageResponse.json()) as {
      repSlug: string;
      intent: string | null;
      messages: Array<{ role: string; content: string }>;
    };

    expect(session.repSlug).toBe("sofia-r");
    expect(session.intent).toBe("business");
    expect(session.messages).toHaveLength(3);
    expect(session.messages[1]?.role).toBe("user");
    expect(session.messages[2]?.role).toBe("assistant");
    expect(session.messages[2]?.content).toMatch(/results vary/i);

    await prisma.funnelSession.delete({ where: { id: started.sessionId } });
  });

  it("returns 404 for unknown rep slug", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", repSlug: "missing-rep-slug" }),
      }),
    );

    expect(response.status).toBe(404);
  });
});
