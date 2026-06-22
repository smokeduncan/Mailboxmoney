import type { CampaignAssetType } from "@prisma/client";
import type { RetrievedChunk } from "@/lib/rag";
import { EMPTY_KNOWLEDGE_FALLBACK } from "@/lib/rag";

export const GENERATION_ASSET_TYPES = [
  "post",
  "ad",
  "email",
  "sms",
  "script",
  "landing_copy",
] as const;

export type CampaignGenerationAssetType = (typeof GENERATION_ASSET_TYPES)[number];

export const MAX_CAMPAIGN_GENERATION_VARIANTS = 3;
export const GENERATION_DEFAULT_COMPLIANCE_STATUS = "needs_review" as const;

export type CampaignGenerationRequest = {
  assetType: CampaignGenerationAssetType;
  goal: string;
  tone?: string;
  audience?: string;
  variantCount?: number;
  funnelSlug?: string;
};

export type NormalizedCampaignGenerationRequest = {
  assetType: CampaignGenerationAssetType;
  goal: string;
  tone: string;
  audience: string;
  variantCount: number;
  funnelSlug: string | null;
};

export type ApprovedGenerationSources = {
  knowledgeContext: string;
  knowledgeChunks: RetrievedChunk[];
  approvedClaims: Array<{ category: string; claimText: string }>;
  disclaimers: string[];
  rebuttalSnippets: string[];
};

export type CampaignGenerationValidationResult =
  | { ok: true; request: NormalizedCampaignGenerationRequest }
  | { ok: false; error: string; code: string };

export type UnsafeClaimScanResult = {
  safe: boolean;
  violations: string[];
};

export type SmsGenerationMetadata = {
  requiresActiveConsent: true;
  optOutReminder: string;
  draftOnly: true;
};

export type CampaignDraftVariant = {
  title: string;
  content: string;
};

export const UNSAFE_CLAIM_RULES = [
  {
    code: "income_guarantee",
    pattern:
      /\b(guarantee(?:d)?\s+(?:income|earnings|profit)|guaranteed\s+results|six[\s-]figure income|get rich quick|quit my job(?:\s+tomorrow)?)\b/i,
  },
  {
    code: "rank_lifestyle",
    pattern:
      /\b(#1 rank|top rank|luxury lifestyle|financial freedom guaranteed|millionaire lifestyle|rank up fast)\b/i,
  },
  {
    code: "health_medical",
    pattern:
      /\b(cures?|treats|heals|fda approved cure|medical guarantee|guaranteed weight loss|clinically proven cure)\b/i,
  },
  {
    code: "easy_money",
    pattern: /\b(easy money|passive income guarantee|no work required|instant riches|effortless income)\b/i,
  },
] as const;

const ASSET_TYPE_LABELS: Record<CampaignGenerationAssetType, string> = {
  post: "Social post",
  ad: "Paid ad copy",
  email: "Email draft",
  sms: "SMS draft",
  script: "Call/script draft",
  landing_copy: "Landing page copy",
};

export function isSupportedGenerationAssetType(
  value: string,
): value is CampaignGenerationAssetType {
  return (GENERATION_ASSET_TYPES as readonly string[]).includes(value);
}

export function scanUnsafeCampaignClaims(text: string): UnsafeClaimScanResult {
  const violations: string[] = [];

  for (const rule of UNSAFE_CLAIM_RULES) {
    if (rule.pattern.test(text)) {
      violations.push(rule.code);
    }
  }

  return { safe: violations.length === 0, violations };
}

export function validateCampaignGenerationRequest(
  input: Partial<CampaignGenerationRequest>,
): CampaignGenerationValidationResult {
  const assetType = input.assetType?.trim();
  const goal = input.goal?.trim() ?? "";

  if (!assetType || !isSupportedGenerationAssetType(assetType)) {
    return {
      ok: false,
      code: "unsupported_asset_type",
      error: "assetType must be one of post, ad, email, sms, script, landing_copy",
    };
  }

  if (!goal) {
    return { ok: false, code: "missing_goal", error: "goal is required" };
  }

  const variantCount = input.variantCount ?? 1;
  if (!Number.isInteger(variantCount) || variantCount < 1 || variantCount > MAX_CAMPAIGN_GENERATION_VARIANTS) {
    return {
      ok: false,
      code: "invalid_variant_count",
      error: `variantCount must be between 1 and ${MAX_CAMPAIGN_GENERATION_VARIANTS}`,
    };
  }

  const unsafe = scanUnsafeCampaignClaims(goal);
  if (!unsafe.safe) {
    return {
      ok: false,
      code: "unsafe_claim_request",
      error: `Requested goal contains unsupported claims: ${unsafe.violations.join(", ")}`,
    };
  }

  return {
    ok: true,
    request: {
      assetType,
      goal,
      tone: input.tone?.trim() || "professional",
      audience: input.audience?.trim() || "prospects in your funnel",
      variantCount,
      funnelSlug: input.funnelSlug?.trim() || null,
    },
  };
}

function formatApprovedClaims(claims: ApprovedGenerationSources["approvedClaims"]): string {
  if (claims.length === 0) return "No active approved claims on file.";
  return claims.map((claim) => `- [${claim.category}] ${claim.claimText}`).join("\n");
}

function formatDisclaimers(disclaimers: string[]): string {
  if (disclaimers.length === 0) {
    return "Results vary. Do not promise income, health outcomes, or guaranteed product results.";
  }
  return disclaimers.join("\n");
}

function formatRebuttals(snippets: string[]): string {
  if (snippets.length === 0) return "No rebuttal snippets included.";
  return snippets.map((snippet) => `- ${snippet}`).join("\n");
}

function assetTemplateInstructions(assetType: CampaignGenerationAssetType): string {
  switch (assetType) {
    case "post":
      return "Write a short social post with a hook, value point, and soft CTA. Stay factual.";
    case "ad":
      return "Write paid ad copy with headline, primary text, and CTA. No launch instructions.";
    case "email":
      return "Write an email subject line and body suitable for manual review before sending.";
    case "sms":
      return "Write a concise SMS draft under 320 characters. Include consent/opt-out reminder metadata block.";
    case "script":
      return "Write a call or video script with opener, key points, and compliant close.";
    case "landing_copy":
      return "Write landing page hero copy and supporting bullets grounded in approved facts.";
    default:
      return "Write compliant marketing copy.";
  }
}

export function buildCampaignGenerationPrompt(
  request: NormalizedCampaignGenerationRequest,
  sources: ApprovedGenerationSources,
): string {
  const approvedContext =
    sources.knowledgeContext.trim() || EMPTY_KNOWLEDGE_FALLBACK;

  return [
    `Campaign Studio draft generation (${ASSET_TYPE_LABELS[request.assetType]})`,
    "STORAGE ONLY — do not publish, send, launch ads, or call external platforms.",
    "",
    "GENERATION INPUT:",
    `- Goal: ${request.goal}`,
    `- Tone: ${request.tone}`,
    `- Audience: ${request.audience}`,
    `- Variants requested: ${request.variantCount}`,
  request.funnelSlug ? `- Funnel context: /r/${request.funnelSlug}` : "",
    "",
    "ASSET TEMPLATE:",
    assetTemplateInstructions(request.assetType),
    "",
    "APPROVED KNOWLEDGE CONTEXT (only factual source):",
    approvedContext,
    "",
    "APPROVED CLAIMS:",
    formatApprovedClaims(sources.approvedClaims),
    "",
    "REQUIRED DISCLAIMERS:",
    formatDisclaimers(sources.disclaimers),
    "",
    "APPROVED REBUTTAL SNIPPETS:",
    formatRebuttals(sources.rebuttalSnippets),
    "",
    "RULES:",
    "- Use ONLY approved knowledge, claims, disclaimers, and rebuttal snippets above.",
    "- Never invent product, income, health, or guarantee claims.",
    "- Output drafts for human review with complianceStatus needs_review.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildSmsGenerationMetadata(): SmsGenerationMetadata {
  return {
    requiresActiveConsent: true,
    optOutReminder: "Reply STOP to opt out. Send only after active consent is recorded.",
    draftOnly: true,
  };
}

export function appendSmsGenerationMetadata(content: string): string {
  const metadata = buildSmsGenerationMetadata();
  return `${content.trim()}\n\n---\nSMS METADATA (draft only):\n- requiresActiveConsent: ${metadata.requiresActiveConsent}\n- optOutReminder: ${metadata.optOutReminder}\n- draftOnly: ${metadata.draftOnly}`;
}

export function buildGenerationRevisionSnapshot(input: {
  request: NormalizedCampaignGenerationRequest;
  sources: ApprovedGenerationSources;
  safety: UnsafeClaimScanResult;
}) {
  return {
    generation: {
      goal: input.request.goal,
      tone: input.request.tone,
      audience: input.request.audience,
      assetType: input.request.assetType,
      variantCount: input.request.variantCount,
      funnelSlug: input.request.funnelSlug,
    },
    sourceSummary: {
      knowledgeChunkCount: input.sources.knowledgeChunks.length,
      approvedClaimCount: input.sources.approvedClaims.length,
      disclaimerCount: input.sources.disclaimers.length,
      rebuttalCount: input.sources.rebuttalSnippets.length,
    },
    safety: input.safety,
  };
}

export function isGenerationAssetType(value: CampaignAssetType): value is CampaignGenerationAssetType {
  return isSupportedGenerationAssetType(value);
}
