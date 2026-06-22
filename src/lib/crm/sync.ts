import { Prisma, type LeadPipelineStage } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getConsentState } from "@/lib/crm/consent";
import {
  extractConversationIntelligence,
  filterAllowedExtractions,
} from "@/lib/crm/extraction";
import { inferPipelineStage, recommendNextBestAction } from "@/lib/crm/next-action";
import { scheduleNurtureSequenceIfMissing } from "@/lib/crm/nurture";
import { mapLeadProfileView } from "@/lib/crm/profile-map";
import { calculateLeadScore } from "@/lib/crm/scoring";
import type { CrmChatMessage, LockableProfileField } from "@/lib/crm/types";

const LOCKABLE_FIELDS: LockableProfileField[] = [
  "displayName",
  "email",
  "phone",
  "location",
  "timezone",
  "preferredContact",
  "pipelineStage",
  "intentClass",
];

function shouldApplyField(
  field: LockableProfileField,
  lockedFields: string[],
  newConfidence: number,
  existingConfidence: number | null,
): boolean {
  if (!lockedFields.includes(field)) return true;
  return newConfidence > (existingConfidence ?? 0);
}

async function latestFieldConfidence(leadProfileId: string, field: string): Promise<number | null> {
  const latest = await prisma.conversationExtraction.findFirst({
    where: { leadProfileId, field },
    orderBy: { createdAt: "desc" },
    select: { confidence: true },
  });
  return latest?.confidence ?? null;
}

export async function recordStageChange(input: {
  leadProfileId: string;
  fromStage: LeadPipelineStage | null;
  toStage: LeadPipelineStage;
  reason: string;
  changedBy: string;
}) {
  if (input.fromStage === input.toStage) return;

  await prisma.leadStageHistory.create({
    data: {
      leadProfileId: input.leadProfileId,
      fromStage: input.fromStage,
      toStage: input.toStage,
      reason: input.reason,
      changedBy: input.changedBy,
    },
  });
}

async function ensureAutoTasks(input: {
  leadProfileId: string;
  nextAction: ReturnType<typeof recommendNextBestAction>;
}) {
  const existing = await prisma.leadTask.findFirst({
    where: {
      leadProfileId: input.leadProfileId,
      status: "pending",
      title: "Review next best action",
    },
  });

  if (existing) return;

  await prisma.leadTask.create({
    data: {
      leadProfileId: input.leadProfileId,
      title: "Review next best action",
      description: input.nextAction.action,
      channel: input.nextAction.suggestedChannel,
      requiresConsent: Boolean(input.nextAction.suggestedChannel),
      blockedByConsent: Boolean(input.nextAction.blockedReason),
      createdBy: "system",
    },
  });
}

export async function syncLeadProfileFromSession(sessionId: string, changedBy = "system") {
  const session = await prisma.funnelSession.findUnique({
    where: { id: sessionId },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      repProfile: { select: { id: true, slug: true, displayName: true } },
      conversions: { select: { type: true } },
      leadProfile: true,
    },
  });

  if (!session) return null;

  const chatMessages: CrmChatMessage[] = session.messages.map((message) => ({
    role: message.role,
    content: message.content,
  }));

  const extraction = extractConversationIntelligence({
    messages: chatMessages,
    chatIntent: session.intent,
  });

  const allowedFields = filterAllowedExtractions(extraction.fields);
  const consent = await getConsentState(sessionId);

  let profile = session.leadProfile;

  if (!profile) {
    try {
      profile = await prisma.leadProfile.create({
        data: {
          sessionId,
          repProfileId: session.repProfileId,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
        return null;
      }

      throw error;
    }
  }

  const lockedFields = profile.repLockedFields;
  const fieldUpdates: Prisma.LeadProfileUpdateInput = {
    intentClass: lockedFields.includes("intentClass") ? profile.intentClass : extraction.intentClass,
    objections: extraction.objections,
    interestSignals: extraction.interestSignals,
    riskFlags: extraction.riskFlags,
    doNotContact: extraction.doNotContact,
    summary: extraction.summary,
  };

  for (const extracted of allowedFields) {
    const field = extracted.field as LockableProfileField;
    if (!LOCKABLE_FIELDS.includes(field)) continue;

    const existingConfidence = await latestFieldConfidence(profile.id, extracted.field);
    if (!shouldApplyField(field, lockedFields, extracted.confidence, existingConfidence)) continue;

    if (field === "displayName") fieldUpdates.displayName = extracted.value;
    if (field === "email") fieldUpdates.email = extracted.value;
    if (field === "phone") fieldUpdates.phone = extracted.value;
    if (field === "location") fieldUpdates.location = extracted.value;
    if (field === "timezone") fieldUpdates.timezone = extracted.value;
    if (field === "preferredContact") fieldUpdates.preferredContact = extracted.value;

    await prisma.conversationExtraction.create({
      data: {
        leadProfileId: profile.id,
        field: extracted.field,
        value: extracted.value,
        confidence: extracted.confidence,
        evidence: extracted.evidence,
        source: "rule",
      },
    });
  }

  for (const signal of extraction.signals) {
    await prisma.leadSignal.create({
      data: {
        leadProfileId: profile.id,
        signalType: signal.signalType,
        tag: signal.tag,
        evidence: signal.evidence,
        confidence: signal.confidence,
      },
    });
  }

  const messageCount = session.messages.filter((message) => message.role === "user").length;
  const hasBookCallConversion = session.conversions.some((item) => item.type === "book_call");
  const hasPurchaseConversion = session.conversions.some((item) => item.type === "purchase");
  const hasSignupConversion = session.conversions.some((item) => item.type === "signup");

  const nextStage = inferPipelineStage({
    currentStage: profile.pipelineStage,
    messageCount,
    score: profile.score,
    doNotContact: extraction.doNotContact,
    hasBookCallConversion,
    hasPurchaseConversion,
    hasSignupConversion,
    repLockedStage: lockedFields.includes("pipelineStage"),
  });

  if (!lockedFields.includes("pipelineStage") && nextStage !== profile.pipelineStage) {
    await recordStageChange({
      leadProfileId: profile.id,
      fromStage: profile.pipelineStage,
      toStage: nextStage,
      reason: "Auto-updated from chat activity",
      changedBy,
    });
    fieldUpdates.pipelineStage = nextStage;
  }

  const mergedEmail = (fieldUpdates.email as string | undefined) ?? profile.email;
  const mergedPhone = (fieldUpdates.phone as string | undefined) ?? profile.phone;
  const mergedStage = (fieldUpdates.pipelineStage as LeadPipelineStage | undefined) ?? profile.pipelineStage;
  const mergedIntent =
    (fieldUpdates.intentClass as typeof profile.intentClass | undefined) ?? profile.intentClass;

  const score = calculateLeadScore({
    messageCount,
    intentClass: mergedIntent,
    interestSignals: extraction.interestSignals,
    objections: extraction.objections,
    riskFlags: extraction.riskFlags,
    hasEmail: Boolean(mergedEmail),
    hasPhone: Boolean(mergedPhone),
    pipelineStage: mergedStage,
    doNotContact: extraction.doNotContact,
  });

  fieldUpdates.score = score.score;
  fieldUpdates.scoreBand = score.band;
  fieldUpdates.scoreReason = score.reason;

  const nextAction = recommendNextBestAction({
    intentClass: mergedIntent,
    pipelineStage: mergedStage,
    objections: extraction.objections,
    interestSignals: extraction.interestSignals,
    consent,
    doNotContact: extraction.doNotContact,
  });

  fieldUpdates.nextBestAction = nextAction.action;

  profile = await prisma.leadProfile.update({
    where: { id: profile.id },
    data: fieldUpdates,
  });

  if (extraction.doNotContact) {
    await prisma.funnelSession.update({
      where: { id: sessionId },
      data: { status: "closed" },
    });
  }

  await ensureAutoTasks({ leadProfileId: profile.id, nextAction });

  if (mergedStage === "nurture") {
    await scheduleNurtureSequenceIfMissing({
      sessionId,
      channel: "email",
      scheduledBy: changedBy,
    });
  }

  if (mergedPhone && !session.phone) {
    await prisma.funnelSession.update({
      where: { id: sessionId },
      data: { phone: mergedPhone },
    });
  }

  return mapLeadProfileView(profile, session, consent, nextAction);
}
