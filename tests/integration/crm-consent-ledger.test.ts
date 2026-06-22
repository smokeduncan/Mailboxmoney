/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { getRepBySlug } from "@/lib/rep";
import {
  getConsentState,
  hasActiveConsent,
  listConsentRecordsForRep,
  recordConsent,
  revokeConsent,
} from "@/lib/crm/consent";
import {
  scheduleAiVoiceCall,
  scheduleEmailFollowUp,
  scheduleSmsFollowUp,
} from "@/lib/crm/follow-up";
import { getCrmLeadDetail } from "@/lib/crm/profile";
import { evaluateHermesActionForRep } from "@/lib/hermes/policy-service";
import { POST as POST_CONSENT } from "@/app/api/crm/leads/[id]/consent/route";
import { env } from "@/lib/env";

const hasDatabase = Boolean(env.databaseUrl);

const mockSession = {
  repSlug: "benjamin-smokovich",
  displayName: "Benjamin Smokovich",
};

vi.mock("@/lib/dashboard-auth", () => ({
  getDashboardSession: vi.fn(async () => mockSession),
  getDashboardSessionForApiRequest: vi.fn(async () => mockSession),
  getDashboardSessionFromBearerHeaders: vi.fn(async () => null),
}));

describe.skipIf(!hasDatabase)("Consent ledger", () => {
  let sessionId = "";
  let leadProfileId = "";
  let otherSessionId = "";
  let otherLeadProfileId = "";
  let repProfileId = "";

  beforeAll(async () => {
    const rep = await getRepBySlug("benjamin-smokovich");
    if (!rep) throw new Error("Seed rep missing");
    repProfileId = rep.id;

    const session = await prisma.funnelSession.create({
      data: {
        repProfileId: rep.id,
        status: "active",
        messages: {
          create: [{ role: "user", content: "I am interested in Perga." }],
        },
        leadProfile: {
          create: {
            repProfileId: rep.id,
            displayName: "Consent Test Lead",
            pipelineStage: "hot",
          },
        },
      },
      include: { leadProfile: true },
    });

    sessionId = session.id;
    leadProfileId = session.leadProfile!.id;

    const otherRep = await getRepBySlug("sofia-r");
    if (!otherRep) throw new Error("Seed downline rep missing");

    const otherSession = await prisma.funnelSession.create({
      data: {
        repProfileId: otherRep.id,
        status: "active",
        leadProfile: {
          create: {
            repProfileId: otherRep.id,
            displayName: "Other Rep Lead",
          },
        },
      },
      include: { leadProfile: true },
    });

    otherSessionId = otherSession.id;
    otherLeadProfileId = otherSession.leadProfile!.id;
  });

  afterAll(async () => {
    for (const id of [sessionId, otherSessionId]) {
      if (!id) continue;
      await prisma.consentRecord.deleteMany({ where: { sessionId: id } }).catch(() => undefined);
      await prisma.followUpJob.deleteMany({ where: { sessionId: id } }).catch(() => undefined);
      await prisma.aiCall.deleteMany({ where: { sessionId: id } }).catch(() => undefined);
      await prisma.funnelSession.delete({ where: { id } }).catch(() => undefined);
    }
  });

  it("blocks follow-up scheduling without consent", async () => {
    const scheduledAt = new Date(Date.now() + 60_000);

    const email = await scheduleEmailFollowUp({
      sessionId,
      scheduledAt,
      scheduledBy: "test",
    });
    const sms = await scheduleSmsFollowUp({ sessionId, scheduledAt, scheduledBy: "test" });
    const voice = await scheduleAiVoiceCall({
      sessionId,
      phone: "+15555550100",
      scheduledAt,
      scheduledBy: "test",
    });

    expect(email.ok).toBe(false);
    expect(sms.ok).toBe(false);
    expect(voice.ok).toBe(false);
    if (!email.ok) expect(email.blockedByConsent).toBe(true);
  });

  it("allows follow-up scheduling after consent is recorded", async () => {
    await recordConsent({
      sessionId,
      channel: "email",
      granted: true,
      source: "prospect-volunteered",
      capturedText: "Yes, email me the product info.",
      recordedBy: "Benjamin Smokovich",
    });
    await recordConsent({
      sessionId,
      channel: "sms",
      granted: true,
      source: "prospect-volunteered",
      capturedText: "Text me tomorrow.",
      recordedBy: "Benjamin Smokovich",
    });
    await recordConsent({
      sessionId,
      channel: "voice",
      granted: true,
      source: "prospect-volunteered",
      capturedText: "A quick call is fine.",
      recordedBy: "Benjamin Smokovich",
    });

    const scheduledAt = new Date(Date.now() + 120_000);

    const email = await scheduleEmailFollowUp({ sessionId, scheduledAt, scheduledBy: "test" });
    const sms = await scheduleSmsFollowUp({ sessionId, scheduledAt, scheduledBy: "test" });
    const voice = await scheduleAiVoiceCall({
      sessionId,
      phone: "+15555550100",
      scheduledAt,
      scheduledBy: "test",
    });

    expect(email.ok).toBe(true);
    expect(sms.ok).toBe(true);
    expect(voice.ok).toBe(true);
  });

  it("blocks future outreach after consent revocation", async () => {
    await revokeConsent({
      sessionId,
      channel: "sms",
      source: "prospect-opt-out",
      capturedText: "Please stop texting me.",
      recordedBy: "Benjamin Smokovich",
    });

    expect(await hasActiveConsent(sessionId, "sms")).toBe(false);

    const blocked = await scheduleSmsFollowUp({
      sessionId,
      scheduledAt: new Date(Date.now() + 180_000),
      scheduledBy: "test",
    });

    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.blockedByConsent).toBe(true);
  });

  it("blocks Hermes SMS execution when session consent is missing", async () => {
    const freshSession = await prisma.funnelSession.create({
      data: {
        repProfileId,
        status: "active",
      },
    });

    const result = await evaluateHermesActionForRep("benjamin-smokovich", "sms.send", {
      mode: "execute",
      sessionId: freshSession.id,
    });

    expect(result?.evaluation.decision).toBe("blocked");
    expect(result?.evaluation.blockedReason).toMatch(/consent/i);

    await prisma.funnelSession.delete({ where: { id: freshSession.id } });
  });

  it("allows Hermes SMS execution when session consent exists", async () => {
    const freshSession = await prisma.funnelSession.create({
      data: {
        repProfileId,
        status: "active",
      },
    });

    await recordConsent({
      sessionId: freshSession.id,
      channel: "sms",
      granted: true,
      source: "prospect-volunteered",
      recordedBy: "Benjamin Smokovich",
    });

    const result = await evaluateHermesActionForRep("benjamin-smokovich", "sms.send", {
      mode: "execute",
      sessionId: freshSession.id,
    });

    expect(result?.evaluation.decision).not.toBe("blocked");

    await prisma.consentRecord.deleteMany({ where: { sessionId: freshSession.id } });
    await prisma.funnelSession.delete({ where: { id: freshSession.id } });
  });

  it("blocks Hermes SMS when consent belongs to another owner org", async () => {
    const unique = Date.now();
    const outsideOwner = await prisma.user.create({
      data: {
        email: `consent-outside-owner-${unique}@rankhackers.io`,
        name: "Outside Owner",
        role: "OWNER",
        profile: {
          create: {
            slug: `consent-outside-owner-${unique}`,
            displayName: "Outside Owner",
          },
        },
      },
      include: { profile: true },
    });

    const outsideSession = await prisma.funnelSession.create({
      data: {
        repProfileId: outsideOwner.profile!.id,
        status: "active",
      },
    });

    try {
      await recordConsent({
        sessionId: outsideSession.id,
        channel: "sms",
        granted: true,
        source: "outside-owner-test",
        recordedBy: "Outside Owner",
      });

      const result = await evaluateHermesActionForRep("benjamin-smokovich", "sms.send", {
        mode: "execute",
        sessionId: outsideSession.id,
      });

      expect(result?.evaluation.decision).toBe("blocked");
      expect(result?.evaluation.blockedReason).toMatch(/consent/i);
    } finally {
      await prisma.consentRecord.deleteMany({ where: { sessionId: outsideSession.id } });
      await prisma.funnelSession.delete({ where: { id: outsideSession.id } }).catch(() => undefined);
      await prisma.repProfile.delete({ where: { id: outsideOwner.profile!.id } }).catch(() => undefined);
      await prisma.user.delete({ where: { id: outsideOwner.id } }).catch(() => undefined);
    }
  });

  it("stores consent ledger entries via CRM API with rep scope", async () => {
    const response = await POST_CONSENT(
      new Request("http://localhost/api/crm/leads/x/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "email",
          granted: true,
          source: "dashboard-manual",
          capturedText: "Prospect asked for email follow-up on the call.",
        }),
      }),
      { params: Promise.resolve({ id: leadProfileId }) },
    );

    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      ledger: Array<{ channel: string; capturedText: string | null; recordedBy: string | null }>;
    };

    expect(json.ledger.some((entry) => entry.channel === "email")).toBe(true);
    expect(json.ledger[0]?.recordedBy).toBe("Benjamin Smokovich");
  });

  it("scopes consent records to org rep profiles", async () => {
    await recordConsent({
      sessionId: otherSessionId,
      channel: "email",
      granted: true,
      source: "other-rep-test",
      recordedBy: "Sofia R.",
      leadProfileId: otherLeadProfileId,
    });

    const benjaminLedger = await listConsentRecordsForRep("benjamin-smokovich");
    const includesOtherRepOnlyLead = benjaminLedger.some(
      (entry) => entry.sessionId === otherSessionId,
    );

    expect(includesOtherRepOnlyLead).toBe(true);

    const detail = await getCrmLeadDetail("sofia-r", otherLeadProfileId);
    expect(detail?.consent.email).toBe(true);

    const state = await getConsentState(otherSessionId);
    expect(state.email).toBe(true);
  });
});
