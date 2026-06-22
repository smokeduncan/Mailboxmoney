import type { FollowUpChannel, LeadIntentClass, LeadPipelineStage, LeadScoreBand } from "@prisma/client";

export type CrmChatMessage = {
  role: string;
  content: string;
};

export type ExtractedField = {
  field: string;
  value: string;
  confidence: number;
  evidence: string;
};

export type ExtractedSignal = {
  signalType: "objection" | "interest" | "risk";
  tag: string;
  confidence: number;
  evidence: string;
};

export type ConversationExtractionResult = {
  fields: ExtractedField[];
  signals: ExtractedSignal[];
  intentClass: LeadIntentClass;
  objections: string[];
  interestSignals: string[];
  riskFlags: string[];
  doNotContact: boolean;
  summary: string;
};

export type ConsentState = {
  email: boolean;
  sms: boolean;
  voice: boolean;
};

export type NextBestAction = {
  action: string;
  executable: boolean;
  blockedReason: string | null;
  suggestedChannel: FollowUpChannel | null;
};

export type LeadScoreResult = {
  score: number;
  band: LeadScoreBand;
  reason: string;
};

export const PIPELINE_STAGES: LeadPipelineStage[] = [
  "new",
  "engaged",
  "hot",
  "booked",
  "purchased",
  "joined",
  "nurture",
  "closed",
  "do_not_contact",
];

export const LOCKABLE_PROFILE_FIELDS = [
  "displayName",
  "email",
  "phone",
  "location",
  "timezone",
  "preferredContact",
  "pipelineStage",
  "intentClass",
] as const;

export type LockableProfileField = (typeof LOCKABLE_PROFILE_FIELDS)[number];

export function isLockableProfileField(value: string): value is LockableProfileField {
  return (LOCKABLE_PROFILE_FIELDS as readonly string[]).includes(value);
}

export function isPipelineStage(value: string): value is LeadPipelineStage {
  return (PIPELINE_STAGES as readonly string[]).includes(value);
}
