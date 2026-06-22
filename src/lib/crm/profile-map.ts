import type { LeadPipelineStage } from "@prisma/client";
import type { getConsentState } from "@/lib/crm/consent";
import type { recommendNextBestAction } from "@/lib/crm/next-action";

export type LeadProfileView = {
  id: string;
  sessionId: string;
  repSlug: string;
  repDisplayName: string;
  displayName: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  timezone: string | null;
  preferredContact: string | null;
  pipelineStage: LeadPipelineStage;
  intentClass: string;
  score: number;
  scoreBand: string;
  scoreReason: string | null;
  summary: string | null;
  nextBestAction: string | null;
  nextActionExecutable: boolean;
  nextActionBlockedReason: string | null;
  objections: string[];
  interestSignals: string[];
  riskFlags: string[];
  doNotContact: boolean;
  consent: { email: boolean; sms: boolean; voice: boolean };
  messageCount: number;
  lastMessage: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export function mapLeadProfileView(
  profile: {
    id: string;
    sessionId: string;
    displayName: string | null;
    email: string | null;
    phone: string | null;
    location: string | null;
    timezone: string | null;
    preferredContact: string | null;
    pipelineStage: LeadPipelineStage;
    intentClass: string;
    score: number;
    scoreBand: string;
    scoreReason: string | null;
    summary: string | null;
    nextBestAction: string | null;
    objections: string[];
    interestSignals: string[];
    riskFlags: string[];
    doNotContact: boolean;
    createdAt: Date;
    updatedAt: Date;
  },
  session: {
    repProfile: { slug: string; displayName: string };
    messages: Array<{ role: string; content: string; createdAt: Date }>;
  },
  consent: Awaited<ReturnType<typeof getConsentState>>,
  nextAction: ReturnType<typeof recommendNextBestAction>,
): LeadProfileView {
  const lastUserMessage = [...session.messages].reverse().find((message) => message.role === "user");

  return {
    id: profile.id,
    sessionId: profile.sessionId,
    repSlug: session.repProfile.slug,
    repDisplayName: session.repProfile.displayName,
    displayName: profile.displayName,
    email: profile.email,
    phone: profile.phone,
    location: profile.location,
    timezone: profile.timezone,
    preferredContact: profile.preferredContact,
    pipelineStage: profile.pipelineStage,
    intentClass: profile.intentClass,
    score: profile.score,
    scoreBand: profile.scoreBand,
    scoreReason: profile.scoreReason,
    summary: profile.summary,
    nextBestAction: profile.nextBestAction,
    nextActionExecutable: nextAction.executable,
    nextActionBlockedReason: nextAction.blockedReason,
    objections: profile.objections,
    interestSignals: profile.interestSignals,
    riskFlags: profile.riskFlags,
    doNotContact: profile.doNotContact,
    consent,
    messageCount: session.messages.filter((message) => message.role === "user").length,
    lastMessage: lastUserMessage?.content ?? null,
    lastMessageAt: lastUserMessage?.createdAt.toISOString() ?? null,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}
