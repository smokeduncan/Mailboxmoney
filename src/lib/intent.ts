export type ChatIntent = "product" | "business" | "nurture" | "unknown";

const PRODUCT_PATTERN =
  /\b(buy|purchase|order|price|pricing|cost|product|sample|try it|ingredient|shipping|subscribe|perga|health|benefit|benefits|athlete|vitamin|brain|trauma|study|studies|performance|supplement)\b/i;
const BUSINESS_PATTERN =
  /\b(join|sign up|signup|income|team|downline|business|side hustle|mlm|opportunity|recruit|become a rep)\b/i;
const NURTURE_PATTERN =
  /\b(skeptic|skeptical|scam|pyramid|not sure|maybe later|think about it|don't trust|dont trust|too good)\b/i;

export function classifyIntent(message: string): ChatIntent {
  const text = message.trim();
  if (!text) return "unknown";

  if (NURTURE_PATTERN.test(text)) return "nurture";
  if (BUSINESS_PATTERN.test(text)) return "business";
  if (PRODUCT_PATTERN.test(text)) return "product";

  return "unknown";
}
