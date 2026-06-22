/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { getCrmLeadDetail, listCrmLeads } from "@/lib/crm/profile";
import { syncLeadProfileFromSession } from "@/lib/crm/sync";
import { recordConsent } from "@/lib/crm/consent";
import { getRepBySlug } from "@/lib/rep";
import { env } from "@/lib/env";

const hasDatabase = Boolean(env.databaseUrl);

describe.skipIf(!hasDatabase)("CRM intelligence", () => {
  let sessionId = "";
  let leadProfileId = "";

  beforeAll(async () => {
    const rep = await getRepBySlug("benjamin-smokovich");
    if (!rep) throw new Error("Seed rep missing");

    const session = await prisma.funnelSession.create({
      data: {
        repProfileId: rep.id,
        status: "active",
        intent: "product",
        messages: {
          create: [
            { role: "assistant", content: "How can I help?" },
            {
              role: "user",
              content:
                "My name is Alex Kim and my email is alex.kim@example.com. Tell me about Perga but this sounds too expensive.",
            },
          ],
        },
      },
    });

    sessionId = session.id;

    const lead = await syncLeadProfileFromSession(sessionId, "test");
    if (!lead) throw new Error("CRM sync failed");
    leadProfileId = lead.id;
  });

  afterAll(async () => {
    if (sessionId) {
      await prisma.funnelSession.delete({ where: { id: sessionId } }).catch(() => undefined);
    }
  });

  it("extracts volunteered identity and objections into lead profile", async () => {
    const detail = await getCrmLeadDetail("benjamin-smokovich", leadProfileId);
    expect(detail).not.toBeNull();
    expect(detail?.email).toBe("alex.kim@example.com");
    expect(detail?.displayName).toBe("Alex Kim");
    expect(detail?.objections).toContain("price");
    expect(detail?.summary).toContain("Alex");
  });

  it("records stage history on sync", async () => {
    const detail = await getCrmLeadDetail("benjamin-smokovich", leadProfileId);
    expect(detail?.stageHistory.length).toBeGreaterThan(0);
  });

  it("blocks outbound next action without consent", async () => {
    await prisma.message.updateMany({
      where: { sessionId, role: "user" },
      data: {
        content:
          "My name is Alex Kim and my email is alex.kim@example.com. I want to move quickly this week.",
      },
    });

    await prisma.leadProfile.update({
      where: { id: leadProfileId },
      data: {
        pipelineStage: "hot",
        score: 80,
        scoreBand: "hot",
        intentClass: "unknown",
        repLockedFields: ["intentClass", "pipelineStage"],
      },
    });

    const refreshed = await syncLeadProfileFromSession(sessionId, "test");
    expect(refreshed?.nextActionExecutable).toBe(false);
    expect(refreshed?.nextActionBlockedReason).toMatch(/consent/i);
  });

  it("allows recommendations after consent is recorded", async () => {
    await recordConsent({
      sessionId,
      channel: "email",
      granted: true,
      source: "prospect-volunteered",
    });

    const refreshed = await syncLeadProfileFromSession(sessionId, "test");
    expect(refreshed?.consent.email).toBe(true);
  });

  it("lists leads for dashboard CRM", async () => {
    const listed = await listCrmLeads("benjamin-smokovich");
    expect(listed?.leads.some((lead) => lead.id === leadProfileId)).toBe(true);
  });
});
