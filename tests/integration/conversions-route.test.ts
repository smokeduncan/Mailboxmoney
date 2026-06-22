/** @vitest-environment node */
import "./load-env";
import { describe, expect, it } from "vitest";
import { POST as chatPost } from "@/app/api/chat/route";
import { POST as conversionPost } from "@/app/api/conversions/route";
import { env } from "@/lib/env";
import { prisma } from "@/lib/db";
import { getRepBySlug } from "@/lib/rep";

async function cleanupSession(sessionId: string) {
  await prisma.conversion.deleteMany({ where: { sessionId } });
  await prisma.message.deleteMany({ where: { sessionId } });
  await prisma.funnelSession.delete({ where: { id: sessionId } });
}

async function startChatSession(repSlug: string) {
  const response = await chatPost(
    new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start", repSlug }),
    }),
  );

  return (await response.json()) as { sessionId: string };
}

const hasDatabase = Boolean(env.databaseUrl);

describe.skipIf(!hasDatabase)("POST /api/conversions", () => {
  it("records purchase conversion with rep sponsor attribution", async () => {
    const started = await startChatSession("sofia-r");

    const response = await conversionPost(
      new Request("http://localhost/api/conversions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: started.sessionId,
          repSlug: "sofia-r",
          type: "purchase",
        }),
      }),
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as { sponsorId: string; type: string };
    const sofia = await getRepBySlug("sofia-r");

    expect(json.type).toBe("purchase");
    expect(json.sponsorId).toBe(sofia?.userId);

    await cleanupSession(started.sessionId);
  });

  it("falls back to Benjamin sponsor when rep slug is unknown", async () => {
    const benjamin = await getRepBySlug("benjamin-smokovich");
    const started = await startChatSession("benjamin-smokovich");

    const response = await conversionPost(
      new Request("http://localhost/api/conversions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: started.sessionId,
          repSlug: "unknown-rep-slug",
          type: "signup",
        }),
      }),
    );

    expect(response.status).toBe(404);

    const fallbackResponse = await conversionPost(
      new Request("http://localhost/api/conversions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: started.sessionId,
          repSlug: "benjamin-smokovich",
          type: "signup",
        }),
      }),
    );

    const json = (await fallbackResponse.json()) as { sponsorId: string };
    expect(json.sponsorId).toBe(benjamin?.userId);

    await cleanupSession(started.sessionId);
  });

  it("uses session rep attribution when explicit rep context is omitted", async () => {
    const sofia = await getRepBySlug("sofia-r");
    const started = await startChatSession("sofia-r");

    const response = await conversionPost(
      new Request("http://localhost/api/conversions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: started.sessionId,
          type: "book_call",
        }),
      }),
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as { sponsorId: string; sessionId: string | null };
    expect(json.sponsorId).toBe(sofia?.userId);
    expect(json.sessionId).toBe(started.sessionId);

    await cleanupSession(started.sessionId);
  });

  it("returns the existing conversion for repeated CTA requests", async () => {
    const started = await startChatSession("benjamin-smokovich");

    const requestBody = {
      sessionId: started.sessionId,
      repSlug: "benjamin-smokovich",
      type: "signup",
    };

    const firstResponse = await conversionPost(
      new Request("http://localhost/api/conversions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      }),
    );
    const secondResponse = await conversionPost(
      new Request("http://localhost/api/conversions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      }),
    );

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(200);

    const first = (await firstResponse.json()) as { id: string };
    const second = (await secondResponse.json()) as { id: string };
    const count = await prisma.conversion.count({
      where: { sessionId: started.sessionId, type: "signup" },
    });

    expect(second.id).toBe(first.id);
    expect(count).toBe(1);

    await cleanupSession(started.sessionId);
  });

  it("falls back to Benjamin sponsor when session and rep context are missing", async () => {
    const benjamin = await getRepBySlug("benjamin-smokovich");

    const response = await conversionPost(
      new Request("http://localhost/api/conversions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "lead",
        }),
      }),
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as { id: string; sponsorId: string; sessionId: string | null };
    expect(json.sponsorId).toBe(benjamin?.userId);
    expect(json.sessionId).toBeNull();

    await prisma.conversion.delete({ where: { id: json.id } });
  });

  it("auto-routes nurture intent into a nurture conversion after chat", async () => {
    const started = await startChatSession("benjamin-smokovich");

    await chatPost(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "message",
          repSlug: "benjamin-smokovich",
          sessionId: started.sessionId,
          message: "I'm skeptical this might be a scam",
        }),
      }),
    );

    const conversions = await prisma.conversion.findMany({
      where: { sessionId: started.sessionId },
    });

    expect(conversions.some((item) => item.type === "nurture")).toBe(true);

    const session = await prisma.funnelSession.findUnique({ where: { id: started.sessionId } });
    expect(session?.status).toBe("nurture");
    expect(session?.intent).toBe("nurture");

    await cleanupSession(started.sessionId);
  }, 15_000);

  it("rejects invalid conversion type", async () => {
    const started = await startChatSession("benjamin-smokovich");

    const response = await conversionPost(
      new Request("http://localhost/api/conversions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: started.sessionId,
          repSlug: "benjamin-smokovich",
          type: "not-a-real-type",
        }),
      }),
    );

    expect(response.status).toBe(400);

    await cleanupSession(started.sessionId);
  });
});
