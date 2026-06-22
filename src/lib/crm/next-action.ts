import type { FollowUpChannel, LeadPipelineStage } from "@prisma/client";
import { consentBlockedMessage, hasConsentForChannel } from "@/lib/crm/consent";
import type { ConsentState, NextBestAction } from "@/lib/crm/types";

export function inferPipelineStage(input: {
  currentStage: LeadPipelineStage;
  messageCount: number;
  score: number;
  doNotContact: boolean;
  hasBookCallConversion: boolean;
  hasPurchaseConversion: boolean;
  hasSignupConversion: boolean;
  repLockedStage: boolean;
}): LeadPipelineStage {
  if (input.repLockedStage) return input.currentStage;
  if (input.doNotContact) return "do_not_contact";
  if (input.hasSignupConversion) return "joined";
  if (input.hasPurchaseConversion) return "purchased";
  if (input.hasBookCallConversion) return "booked";
  if (input.score >= 70) return "hot";
  if (input.messageCount >= 2) return "engaged";
  if (input.messageCount === 0) return "new";
  return input.currentStage === "new" ? "engaged" : input.currentStage;
}

export function recommendNextBestAction(input: {
  intentClass: string;
  pipelineStage: LeadPipelineStage;
  objections: string[];
  interestSignals: string[];
  consent: ConsentState;
  doNotContact: boolean;
}): NextBestAction {
  if (input.doNotContact || input.pipelineStage === "do_not_contact") {
    return {
      action: "Do not contact. Honor the prospect's request and close the loop politely.",
      executable: false,
      blockedReason: "Do-not-contact language detected.",
      suggestedChannel: null,
    };
  }

  let action = "Review the conversation summary and respond with approved product or business documentation only.";
  let suggestedChannel: FollowUpChannel | null = null;
  let requiresOutbound = false;

  if (input.intentClass === "product_buyer" || input.interestSignals.includes("product_curiosity")) {
    action = "Share approved product documentation and answer factual questions from uploaded sources.";
  } else if (input.intentClass === "business_prospect" || input.interestSignals.includes("business_curiosity")) {
    action = "Explain the opportunity at a high level with income disclaimers — no guarantees.";
  } else if (input.intentClass === "skeptical" || input.objections.includes("mlm_scam")) {
    action = "Use the approved scam/pyramid rebuttal and offer FAQ plus disclaimers.";
  } else if (input.objections.includes("price")) {
    action = "Use the approved price objection script and clarify what is included.";
  } else if (input.pipelineStage === "hot" || input.pipelineStage === "booked") {
    action = "Prospect looks warm — confirm next step inside chat before any outbound follow-up.";
    suggestedChannel = "email";
    requiresOutbound = true;
  } else if (input.pipelineStage === "nurture" || input.intentClass === "nurture") {
    action = "Keep nurture inside the funnel unless the prospect volunteers contact details and consent.";
  }

  if (requiresOutbound && suggestedChannel && !hasConsentForChannel(input.consent, suggestedChannel)) {
    return {
      action: `${action} Obtain explicit ${suggestedChannel} consent before outbound follow-up.`,
      executable: false,
      blockedReason: consentBlockedMessage(suggestedChannel),
      suggestedChannel,
    };
  }

  return {
    action,
    executable: !requiresOutbound,
    blockedReason: null,
    suggestedChannel,
  };
}
