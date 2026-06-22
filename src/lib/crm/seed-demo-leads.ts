import type {
  ConversionType,
  LeadIntentClass,
  LeadPipelineStage,
  LeadScoreBand,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { recordConsent } from "@/lib/crm/consent";
import { recordStageChange, syncLeadProfileFromSession } from "@/lib/crm/sync";

export const CRM_SEED_TAG = "[crm-seed]";

type DemoProspect = {
  displayName: string;
  email?: string;
  phone?: string;
  location?: string;
  intent: string | null;
  sessionStatus: "active" | "nurture" | "converted" | "closed";
  messages: Array<{ role: "assistant" | "user"; content: string }>;
  conversions?: ConversionType[];
  consent?: Array<{ channel: "email" | "sms" | "voice"; granted: boolean }>;
  stage: LeadPipelineStage;
  intentClass: LeadIntentClass;
  score: number;
  scoreBand: LeadScoreBand;
  scoreReason: string;
  note?: string;
};

const DEMO_PROSPECTS: DemoProspect[] = [
  {
    displayName: "Maria Chen",
    stage: "new",
    intentClass: "unknown",
    score: 10,
    scoreBand: "cold",
    scoreReason: "Opened chat only — no prospect reply yet.",
    sessionStatus: "active",
    intent: null,
    messages: [{ role: "assistant", content: `${CRM_SEED_TAG} Hey Maria — curious about the product or the business side?` }],
  },
  {
    displayName: "Alex Kim",
    email: "alex.kim@example.com",
    stage: "engaged",
    intentClass: "product_buyer",
    score: 45,
    scoreBand: "warm",
    scoreReason: "Product questions with volunteered email.",
    sessionStatus: "active",
    intent: "product",
    messages: [
      { role: "assistant", content: `${CRM_SEED_TAG} Happy to help with product questions.` },
      { role: "user", content: "My name is Alex Kim and my email is alex.kim@example.com. What are the Perga ingredients?" },
      { role: "user", content: "Also curious about athlete use cases in the research docs." },
    ],
  },
  {
    displayName: "Jordan Walsh",
    email: "jordan.walsh@example.com",
    phone: "555-010-2244",
    location: "Austin, TX",
    stage: "hot",
    intentClass: "product_buyer",
    score: 78,
    scoreBand: "hot",
    scoreReason: "Urgency + product interest + contact info volunteered.",
    sessionStatus: "active",
    intent: "product",
    messages: [
      { role: "assistant", content: `${CRM_SEED_TAG} Ask me anything about PERGA from the approved docs.` },
      { role: "user", content: "I'm Jordan Walsh — jordan.walsh@example.com. Call me at 555-010-2244. I'm in Austin, TX." },
      { role: "user", content: "I want to try Perga this week. What does the research say about athletes?" },
    ],
    consent: [{ channel: "email", granted: true }],
  },
  {
    displayName: "Taylor Brooks",
    email: "taylor.brooks@example.com",
    stage: "booked",
    intentClass: "business_prospect",
    score: 72,
    scoreBand: "hot",
    scoreReason: "Booked a follow-up call from chat.",
    sessionStatus: "converted",
    intent: "business",
    messages: [
      { role: "assistant", content: `${CRM_SEED_TAG} I can explain the business side with disclaimers.` },
      { role: "user", content: "My name is Taylor Brooks, email taylor.brooks@example.com. I'd like to book a call about joining." },
    ],
    conversions: ["book_call"],
    consent: [{ channel: "email", granted: true }, { channel: "voice", granted: true }],
  },
  {
    displayName: "Chris Nguyen",
    email: "chris.nguyen@example.com",
    stage: "purchased",
    intentClass: "product_buyer",
    score: 85,
    scoreBand: "hot",
    scoreReason: "Completed product purchase from funnel.",
    sessionStatus: "converted",
    intent: "product",
    messages: [
      { role: "assistant", content: `${CRM_SEED_TAG} I can share approved product info only.` },
      { role: "user", content: "Chris Nguyen here — chris.nguyen@example.com. Ready to purchase Perga today." },
    ],
    conversions: ["purchase"],
  },
  {
    displayName: "Sam Rivera",
    email: "sam.rivera@example.com",
    stage: "joined",
    intentClass: "business_prospect",
    score: 80,
    scoreBand: "hot",
    scoreReason: "Signed up as a rep through the funnel.",
    sessionStatus: "converted",
    intent: "business",
    messages: [
      { role: "assistant", content: `${CRM_SEED_TAG} Want to explore the business opportunity?` },
      { role: "user", content: "Sam Rivera — sam.rivera@example.com. I want to join and build a team." },
    ],
    conversions: ["signup"],
  },
  {
    displayName: "Pat Morgan",
    stage: "nurture",
    intentClass: "nurture",
    score: 28,
    scoreBand: "cold",
    scoreReason: "Asked for time to think — nurture track.",
    sessionStatus: "nurture",
    intent: "nurture",
    messages: [
      { role: "assistant", content: `${CRM_SEED_TAG} No pressure — review the docs at your pace.` },
      { role: "user", content: "I need to think about it and maybe talk to my spouse first." },
    ],
  },
  {
    displayName: "Riley Davis",
    stage: "engaged",
    intentClass: "skeptical",
    score: 22,
    scoreBand: "cold",
    scoreReason: "Scam and price objections — needs compliant rebuttals.",
    sessionStatus: "nurture",
    intent: "nurture",
    messages: [
      { role: "assistant", content: `${CRM_SEED_TAG} Healthy skepticism is smart.` },
      { role: "user", content: "This sounds like a pyramid scam and it's too expensive." },
      { role: "user", content: "Show me proof from the studies before I go further." },
    ],
  },
  {
    displayName: "Casey Ford",
    stage: "do_not_contact",
    intentClass: "nurture",
    score: 0,
    scoreBand: "cold",
    scoreReason: "Prospect requested do-not-contact.",
    sessionStatus: "closed",
    intent: "nurture",
    messages: [
      { role: "assistant", content: `${CRM_SEED_TAG} How can I help today?` },
      { role: "user", content: "Stop texting me. Do not contact me again." },
    ],
  },
  {
    displayName: "Drew Patel",
    email: "drew.patel@example.com",
    stage: "closed",
    intentClass: "product_buyer",
    score: 35,
    scoreBand: "cold",
    scoreReason: "Closed after reviewing docs — not moving forward now.",
    sessionStatus: "closed",
    intent: "product",
    messages: [
      { role: "assistant", content: `${CRM_SEED_TAG} Happy to answer product questions.` },
      { role: "user", content: "My name is Drew Patel, drew.patel@example.com. Thanks, but I'm not moving forward." },
    ],
  },
];

async function deleteExistingSeedSessions() {
  const sessions = await prisma.funnelSession.findMany({
    where: { messages: { some: { content: { contains: CRM_SEED_TAG } } } },
    select: { id: true },
  });

  for (const session of sessions) {
    await prisma.funnelSession.delete({ where: { id: session.id } });
  }

  return sessions.length;
}

export async function seedCrmDemoLeads(input: {
  repProfileId: string;
  sponsorUserId: string;
}): Promise<number> {
  await deleteExistingSeedSessions();

  let created = 0;

  for (const prospect of DEMO_PROSPECTS) {
    const session = await prisma.funnelSession.create({
      data: {
        repProfileId: input.repProfileId,
        status: prospect.sessionStatus,
        intent: prospect.intent,
        messages: {
          create: prospect.messages.map((message) => ({
            role: message.role,
            content: message.content,
          })),
        },
      },
    });

    if (prospect.conversions) {
      for (const type of prospect.conversions) {
        await prisma.conversion.create({
          data: {
            sessionId: session.id,
            type,
            sponsorId: input.sponsorUserId,
            amount: type === "purchase" ? 149 : undefined,
            volume: type === "purchase" ? 149 : undefined,
          },
        });
      }
    }

    if (prospect.consent) {
      for (const entry of prospect.consent) {
        await recordConsent({
          sessionId: session.id,
          channel: entry.channel,
          granted: entry.granted,
          source: "prospect-volunteered",
        });
      }
    }

    const synced = await syncLeadProfileFromSession(session.id, "crm-seed");
    if (!synced) continue;

    const profile = await prisma.leadProfile.findUnique({ where: { sessionId: session.id } });
    if (!profile) continue;

    if (profile.pipelineStage !== prospect.stage) {
      await recordStageChange({
        leadProfileId: profile.id,
        fromStage: profile.pipelineStage,
        toStage: prospect.stage,
        reason: "CRM demo seed profile",
        changedBy: "crm-seed",
      });
    }

    await prisma.leadProfile.update({
      where: { id: profile.id },
      data: {
        displayName: prospect.displayName,
        email: prospect.email ?? synced.email,
        phone: prospect.phone ?? synced.phone,
        location: prospect.location ?? synced.location,
        pipelineStage: prospect.stage,
        intentClass: prospect.intentClass,
        score: prospect.score,
        scoreBand: prospect.scoreBand,
        scoreReason: prospect.scoreReason,
        doNotContact: prospect.stage === "do_not_contact",
        repLockedFields: ["displayName", "pipelineStage", "intentClass", "email"],
      },
    });

    if (prospect.note) {
      await prisma.leadNote.create({
        data: {
          leadProfileId: profile.id,
          content: prospect.note,
          author: "Benjamin Smokovich",
        },
      });
    }

    created += 1;
  }

  return created;
}

export const CRM_SEED_DISPLAY_NAMES = DEMO_PROSPECTS.map((prospect) => prospect.displayName);
