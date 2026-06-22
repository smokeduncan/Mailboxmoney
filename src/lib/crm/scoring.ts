import type { LeadPipelineStage, LeadScoreBand } from "@prisma/client";
import type { LeadScoreResult } from "@/lib/crm/types";

export function scoreBandForValue(score: number): LeadScoreBand {
  if (score >= 70) return "hot";
  if (score >= 40) return "warm";
  return "cold";
}

export function calculateLeadScore(input: {
  messageCount: number;
  intentClass: string;
  interestSignals: string[];
  objections: string[];
  riskFlags: string[];
  hasEmail: boolean;
  hasPhone: boolean;
  pipelineStage: LeadPipelineStage;
  doNotContact: boolean;
}): LeadScoreResult {
  if (input.doNotContact) {
    return {
      score: 0,
      band: "cold",
      reason: "Prospect requested do-not-contact.",
    };
  }

  let score = 10;
  const reasons: string[] = [];

  if (input.messageCount >= 2) {
    score += 10;
    reasons.push("engaged in chat");
  }
  if (input.messageCount >= 4) {
    score += 10;
    reasons.push("multiple messages");
  }
  if (input.intentClass === "product_buyer") {
    score += 20;
    reasons.push("product interest");
  }
  if (input.intentClass === "business_prospect") {
    score += 15;
    reasons.push("business interest");
  }
  if (input.interestSignals.includes("urgency")) {
    score += 15;
    reasons.push("urgency signal");
  }
  if (input.hasEmail) {
    score += 15;
    reasons.push("email volunteered");
  }
  if (input.hasPhone) {
    score += 10;
    reasons.push("phone volunteered");
  }
  if (input.pipelineStage === "hot" || input.pipelineStage === "booked") {
    score += 15;
    reasons.push("advanced pipeline stage");
  }

  for (const objection of input.objections) {
    score -= 5;
    reasons.push(`objection: ${objection}`);
  }
  if (input.intentClass === "skeptical") {
    score -= 10;
    reasons.push("skeptical intent");
  }
  for (const risk of input.riskFlags) {
    score -= 8;
    reasons.push(`risk: ${risk}`);
  }

  score = Math.max(0, Math.min(100, score));
  const band = scoreBandForValue(score);

  return {
    score,
    band,
    reason: reasons.length > 0 ? reasons.join("; ") : "Limited engagement so far.",
  };
}
