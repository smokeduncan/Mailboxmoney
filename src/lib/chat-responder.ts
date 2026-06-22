import type { ChatIntent } from "@/lib/intent";
import { classifyIntent } from "@/lib/intent";

const COMPLIANCE_FOOTER =
  "I share general info only — no income, health, or product-result guarantees.";

export function buildOpeningMessage(repDisplayName: string): string {
  return `Hey there 👋 — I'm ${repDisplayName}'s AI assistant. Curious about the product, the income side, or both?`;
}

export function generatePlaceholderReply(input: {
  repDisplayName: string;
  userMessage: string;
  intent?: ChatIntent;
}): { content: string; intent: ChatIntent } {
  const intent = input.intent ?? classifyIntent(input.userMessage);
  const rep = input.repDisplayName.trim() || "your rep";

  let content: string;

  switch (intent) {
    case "product":
      content = `Happy to help with product questions about what's in the approved docs. Tell me what you'd like to know — ingredients, research summaries, athlete use cases, or how ${rep} shares the product — and I'll stick to uploaded sources only.`;
      break;
    case "business":
      content = `Thanks for asking about the business side with ${rep}. Results vary and there's no guarantee of income — anyone promising otherwise isn't being straight with you. I can explain how the funnel and team tools work at a high level. Are you exploring extra income or building a team long term?`;
      break;
    case "nurture":
      content = `That's a fair place to start — healthy skepticism is smart. I won't hype you. Ask anything factual about the products or how ${rep}'s funnel works, and I'll keep answers grounded. What would make you feel comfortable taking a next step?`;
      break;
    default:
      content = `Got it. Are you mostly curious about the product, the business opportunity with ${rep}, or both? I'll keep answers factual and compliant — no hype.`;
      break;
  }

  return {
    intent,
    content: `${content} ${COMPLIANCE_FOOTER}`,
  };
}
