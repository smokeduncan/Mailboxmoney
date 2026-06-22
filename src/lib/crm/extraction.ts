import type { LeadIntentClass } from "@prisma/client";
import { classifyIntent } from "@/lib/intent";
import type { ConversationExtractionResult, CrmChatMessage, ExtractedField, ExtractedSignal } from "@/lib/crm/types";

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const PHONE_PATTERN = /\b(?:\+?1[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}\b/;
const NAME_PATTERN = /\b(?:my name is|i am|i'm|call me)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i;
const LOCATION_PATTERN = /\b(?:i'm in|i am in|located in|based in|from)\s+([A-Za-z .,'-]{2,40})/i;
const TIMEZONE_PATTERN = /\b(?:timezone|time zone)\s*(?:is|:)?\s*([A-Za-z/_+-]{3,40})/i;
const PREFERRED_CONTACT_PATTERN =
  /\b(?:text me|email me|call me|reach me by|contact me (?:by|via|on))\s+(email|phone|text|sms|call)\b/i;

const DO_NOT_CONTACT_PATTERN =
  /\b(?:do not contact|don't contact|dont contact|stop texting|stop emailing|stop calling|leave me alone|unsubscribe|remove me)\b/i;

const OBJECTION_PATTERNS: Array<{ tag: string; pattern: RegExp }> = [
  { tag: "price", pattern: /\b(?:too expensive|price|pricing|cost|afford|money)\b/i },
  { tag: "mlm_scam", pattern: /\b(?:scam|pyramid|mlm|sketchy|ripoff|fraud)\b/i },
  { tag: "time", pattern: /\b(?:no time|too busy|don't have time|dont have time)\b/i },
  { tag: "partner_spouse", pattern: /\b(?:ask my (?:wife|husband|spouse|partner)|talk to my (?:wife|husband|spouse|partner))\b/i },
  { tag: "skepticism", pattern: /\b(?:skeptic|skeptical|not sure|don't trust|dont trust|too good to be true)\b/i },
  { tag: "proof", pattern: /\b(?:show proof|any proof|studies|evidence|prove it)\b/i },
  { tag: "product_fit", pattern: /\b(?:not for me|doesn't fit|doesnt fit|wrong product)\b/i },
  { tag: "not_ready", pattern: /\b(?:not ready|maybe later|think about it|sleep on it)\b/i },
];

const INTEREST_PATTERNS: Array<{ tag: string; pattern: RegExp }> = [
  { tag: "product_curiosity", pattern: /\b(?:product|ingredient|perga|sample|try it|health benefit)\b/i },
  { tag: "business_curiosity", pattern: /\b(?:join|business|income|team|side hustle|opportunity)\b/i },
  { tag: "urgency", pattern: /\b(?:today|this week|asap|soon|ready now)\b/i },
  { tag: "timing_later", pattern: /\b(?:next month|later this year|after|when i)\b/i },
  { tag: "budget_sensitive", pattern: /\b(?:budget|afford|expensive|cost)\b/i },
  { tag: "proof_requested", pattern: /\b(?:studies|research|documentation|proof)\b/i },
  { tag: "decision_maker", pattern: /\b(?:my (?:wife|husband|partner|spouse)|we decide|ask my)\b/i },
];

const RISK_PATTERNS: Array<{ tag: string; pattern: RegExp }> = [
  { tag: "income_claim_risk", pattern: /\b(?:guarantee.*income|six figures|get rich|quit my job)\b/i },
  { tag: "medical_claim_risk", pattern: /\b(?:cure|treat|diagnose|brain trauma|medical advice)\b/i },
  { tag: "angry_tone", pattern: /\b(?:this is bull|crap|garbage|angry|furious|lawsuit)\b/i },
  { tag: "unsupported_claim_request", pattern: /\b(?:promise me|guarantee me|will i make)\b/i },
];

function userMessages(messages: CrmChatMessage[]): CrmChatMessage[] {
  return messages.filter((message) => message.role === "user");
}

function userText(messages: CrmChatMessage[]): string {
  return userMessages(messages)
    .map((message) => message.content)
    .join("\n");
}

function pushUnique(list: string[], value: string) {
  if (!list.includes(value)) list.push(value);
}

function extractFieldsFromText(text: string): ExtractedField[] {
  const fields: ExtractedField[] = [];

  const emailMatch = text.match(EMAIL_PATTERN);
  if (emailMatch) {
    fields.push({
      field: "email",
      value: emailMatch[0],
      confidence: 0.95,
      evidence: emailMatch[0],
    });
  }

  const phoneMatch = text.match(PHONE_PATTERN);
  if (phoneMatch) {
    fields.push({
      field: "phone",
      value: phoneMatch[0],
      confidence: 0.9,
      evidence: phoneMatch[0],
    });
  }

  const nameMatch = text.match(NAME_PATTERN);
  if (nameMatch?.[1]) {
    fields.push({
      field: "displayName",
      value: nameMatch[1].trim(),
      confidence: 0.85,
      evidence: nameMatch[0],
    });
  }

  const locationMatch = text.match(LOCATION_PATTERN);
  if (locationMatch?.[1]) {
    fields.push({
      field: "location",
      value: locationMatch[1].trim(),
      confidence: 0.8,
      evidence: locationMatch[0],
    });
  }

  const timezoneMatch = text.match(TIMEZONE_PATTERN);
  if (timezoneMatch?.[1]) {
    fields.push({
      field: "timezone",
      value: timezoneMatch[1].trim(),
      confidence: 0.85,
      evidence: timezoneMatch[0],
    });
  }

  const preferredMatch = text.match(PREFERRED_CONTACT_PATTERN);
  if (preferredMatch?.[1]) {
    fields.push({
      field: "preferredContact",
      value: preferredMatch[1].toLowerCase(),
      confidence: 0.85,
      evidence: preferredMatch[0],
    });
  }

  return fields;
}

function extractSignals(text: string): ExtractedSignal[] {
  const signals: ExtractedSignal[] = [];

  for (const item of OBJECTION_PATTERNS) {
    const match = text.match(item.pattern);
    if (match) {
      signals.push({
        signalType: "objection",
        tag: item.tag,
        confidence: 0.8,
        evidence: match[0],
      });
    }
  }

  for (const item of INTEREST_PATTERNS) {
    const match = text.match(item.pattern);
    if (match) {
      signals.push({
        signalType: "interest",
        tag: item.tag,
        confidence: 0.75,
        evidence: match[0],
      });
    }
  }

  for (const item of RISK_PATTERNS) {
    const match = text.match(item.pattern);
    if (match) {
      signals.push({
        signalType: "risk",
        tag: item.tag,
        confidence: 0.85,
        evidence: match[0],
      });
    }
  }

  return signals;
}

export function classifyLeadIntent(messages: CrmChatMessage[], chatIntent: string | null): LeadIntentClass {
  const text = userText(messages);
  const intent = chatIntent ?? classifyIntent(text);

  if (DO_NOT_CONTACT_PATTERN.test(text)) return "nurture";
  if (/\b(?:already a rep|i'm a rep|im a rep|existing rep)\b/i.test(text)) return "existing_rep";
  if (/\b(?:support|help desk|customer service|refund)\b/i.test(text)) return "support";
  if (intent === "nurture" || OBJECTION_PATTERNS.some((item) => item.tag === "mlm_scam" && item.pattern.test(text))) {
    return "skeptical";
  }
  if (intent === "business") return "business_prospect";
  if (intent === "product") return "product_buyer";
  if (intent === "nurture") return "nurture";
  return "unknown";
}

export function buildConversationSummary(messages: CrmChatMessage[], intentClass: LeadIntentClass): string {
  const users = userMessages(messages);
  if (users.length === 0) return "No prospect messages yet.";

  const lastUser = users.at(-1)?.content ?? "";
  const preview = lastUser.length > 120 ? `${lastUser.slice(0, 117)}...` : lastUser;

  return `Prospect intent: ${intentClass.replace(/_/g, " ")}. Latest message: "${preview}"`;
}

/** Rule-based extraction from volunteered / clearly implied chat content only. */
export function extractConversationIntelligence(input: {
  messages: CrmChatMessage[];
  chatIntent?: string | null;
}): ConversationExtractionResult {
  const text = userText(input.messages);
  const fields = extractFieldsFromText(text);
  const signals = extractSignals(text);
  const intentClass = classifyLeadIntent(input.messages, input.chatIntent ?? null);

  const objections: string[] = [];
  const interestSignals: string[] = [];
  const riskFlags: string[] = [];

  for (const signal of signals) {
    if (signal.signalType === "objection") pushUnique(objections, signal.tag);
    if (signal.signalType === "interest") pushUnique(interestSignals, signal.tag);
    if (signal.signalType === "risk") pushUnique(riskFlags, signal.tag);
  }

  const doNotContact = DO_NOT_CONTACT_PATTERN.test(text);
  if (doNotContact) pushUnique(riskFlags, "do_not_contact");

  return {
    fields,
    signals,
    intentClass,
    objections,
    interestSignals,
    riskFlags,
    doNotContact,
    summary: buildConversationSummary(input.messages, intentClass),
  };
}

/** Block inferring protected/sensitive traits — never extract these field names. */
export function isSensitiveInferenceField(field: string): boolean {
  return [
    "healthCondition",
    "incomeLevel",
    "familyStatus",
    "religion",
    "politicalView",
    "race",
    "age",
    "gender",
  ].includes(field);
}

export function filterAllowedExtractions(fields: ExtractedField[]): ExtractedField[] {
  return fields.filter((field) => !isSensitiveInferenceField(field.field));
}
