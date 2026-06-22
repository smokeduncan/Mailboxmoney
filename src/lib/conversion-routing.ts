import type { ConversionType, FunnelSessionStatus } from "@prisma/client";
import type { ChatIntent } from "@/lib/intent";

export type ConversionCta = {
  type: ConversionType;
  label: string;
};

export const CONVERSION_CTAS: ConversionCta[] = [
  { type: "purchase", label: "Buy product" },
  { type: "signup", label: "Join business" },
  { type: "book_call", label: "Book a call" },
  { type: "lead", label: "Keep me updated" },
];

const SUPPORTED_CONVERSION_TYPES = new Set<ConversionType>([
  "purchase",
  "signup",
  "lead",
  "book_call",
  "nurture",
]);

export function isSupportedConversionType(value: string): value is ConversionType {
  return SUPPORTED_CONVERSION_TYPES.has(value as ConversionType);
}

/** Map chat intent to the primary suggested conversion action. */
export function intentToSuggestedConversion(intent: ChatIntent | string | null): ConversionType | null {
  switch (intent) {
    case "product":
      return "purchase";
    case "business":
      return "signup";
    case "nurture":
      return "lead";
    default:
      return null;
  }
}

/** Map chat intent to an auto-routed conversion type (for passive nurture tagging). */
export function intentToAutoConversion(intent: ChatIntent | string | null): ConversionType | null {
  if (intent === "nurture") return "nurture";
  return null;
}

export function sessionStatusForConversion(type: ConversionType): FunnelSessionStatus {
  switch (type) {
    case "nurture":
    case "lead":
      return "nurture";
    default:
      return "converted";
  }
}

export function conversionConfirmation(type: ConversionType, repDisplayName: string): string {
  switch (type) {
    case "purchase":
      return `Got it — we'll route your product interest through ${repDisplayName}'s funnel. Checkout opens when configured.`;
    case "signup":
      return `Thanks! ${repDisplayName} will be attributed as your sponsor for business signup. Our team will follow up with next steps.`;
    case "book_call":
      return `Call request saved. ${repDisplayName}'s team will reach out to schedule — no spam, no hype.`;
    case "lead":
      return `You're on the list. We'll keep you updated with factual info only — no income or health claims.`;
    case "nurture":
      return `No pressure. We'll follow up when you're ready with grounded answers only.`;
    default:
      return "Thanks — your request was saved.";
  }
}
