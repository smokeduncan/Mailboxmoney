import { prisma } from "@/lib/db";

export type RebuttalView = {
  id: string;
  title: string;
  tags: string[];
  script: string;
  complianceNote: string | null;
  usageCount: number;
};

export type RebuttalMatch = RebuttalView & {
  matchedTag: string;
  score: number;
};

export type MatchRebuttalResult =
  | { matched: true; rebuttal: RebuttalMatch }
  | { matched: false };

export const DEFAULT_REBUTTALS: Array<{
  title: string;
  tags: string[];
  script: string;
  complianceNote?: string;
}> = [
  {
    title: "Objection: too expensive",
    tags: ["too expensive", "expensive", "price", "pricing", "cost", "afford", "money back"],
    script: [
      "I hear you — price matters, especially when you're comparing options.",
      "What's included is the funnel, grounded chat, and sponsor attribution so you're not rebuilding the tech stack yourself. We also don't hype results — earnings and product outcomes vary.",
      "If it's helpful, I can walk through what's included vs. what you'd need to assemble on your own. No pressure — you can review the FAQ and disclaimers first.",
    ].join("\n\n"),
    complianceNote: "Do not promise ROI, quick payback, or guaranteed earnings.",
  },
  {
    title: "Objection: scam or pyramid",
    tags: ["scam", "pyramid", "sketchy", "fraud", "ponzi", "ripoff", "rip off", "mlm scheme"],
    script: [
      "That's a fair question — you should never join anything that feels shady.",
      "Rankhackers.io is built around compliant funnels, documented product info, and clear income disclaimers. Results vary and there are no guaranteed earnings.",
      "I'm happy to share what's documented in the approved materials and let you decide at your own pace — no pressure.",
    ].join("\n\n"),
    complianceNote: "Do not attack competitors or guarantee legitimacy beyond approved facts.",
  },
  {
    title: "Objection: need to think about it",
    tags: ["think about it", "maybe later", "not ready", "need time", "sleep on it"],
    script: [
      "Totally fine — this isn't a pressure close.",
      "Take the time you need to review the product info, disclaimers, and how the funnel works.",
      "If questions come up later, I'm here with factual answers from the approved docs only.",
    ].join("\n\n"),
  },
  {
    title: "Objection: don't trust it",
    tags: ["don't trust", "dont trust", "skeptic", "skeptical", "too good to be true", "sounds fake"],
    script: [
      "Healthy skepticism is smart — I won't hype you.",
      "I can only share what's in the approved product and business documentation, including where results vary and nothing is guaranteed.",
      "What specific concern would you like me to address from the documented materials?",
    ].join("\n\n"),
  },
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeMessage(message: string): string {
  return message.trim().toLowerCase().replace(/\s+/g, " ");
}

export function scoreRebuttalTags(message: string, tags: string[]): { score: number; matchedTag: string | null } {
  const normalized = normalizeMessage(message);
  if (!normalized) return { score: 0, matchedTag: null };

  let bestScore = 0;
  let matchedTag: string | null = null;

  for (const rawTag of tags) {
    const tag = rawTag.trim().toLowerCase();
    if (!tag) continue;

    const pattern = new RegExp(`\\b${escapeRegExp(tag).replace(/\\ /g, "\\s+")}\\b`, "i");
    if (!pattern.test(normalized)) continue;

    const score = tag.length + (tag.includes(" ") ? 5 : 0);
    if (score > bestScore) {
      bestScore = score;
      matchedTag = rawTag;
    }
  }

  return { score: bestScore, matchedTag };
}

export function pickBestRebuttalMatch(
  message: string,
  rebuttals: RebuttalView[],
): RebuttalMatch | null {
  let best: RebuttalMatch | null = null;

  for (const rebuttal of rebuttals) {
    const { score, matchedTag } = scoreRebuttalTags(message, rebuttal.tags);
    if (score === 0 || !matchedTag) continue;

    const candidate: RebuttalMatch = {
      ...rebuttal,
      matchedTag,
      score,
    };

    if (!best || candidate.score > best.score) {
      best = candidate;
    }
  }

  return best;
}

function mapRebuttal(rebuttal: {
  id: string;
  title: string;
  tags: string[];
  script: string;
  complianceNote: string | null;
  usageCount: number;
}): RebuttalView {
  return {
    id: rebuttal.id,
    title: rebuttal.title,
    tags: rebuttal.tags,
    script: rebuttal.script,
    complianceNote: rebuttal.complianceNote,
    usageCount: rebuttal.usageCount,
  };
}

export async function listRebuttals(): Promise<RebuttalView[]> {
  const rows = await prisma.rebuttal.findMany({ orderBy: { title: "asc" } });
  return rows.map(mapRebuttal);
}

export async function matchRebuttal(message: string): Promise<MatchRebuttalResult> {
  const trimmed = message.trim();
  if (!trimmed) return { matched: false };

  const rebuttals = await listRebuttals();
  const match = pickBestRebuttalMatch(trimmed, rebuttals);
  if (!match) return { matched: false };

  return { matched: true, rebuttal: match };
}

export async function incrementRebuttalUsage(id: string): Promise<number> {
  const updated = await prisma.rebuttal.update({
    where: { id },
    data: { usageCount: { increment: 1 } },
    select: { usageCount: true },
  });

  return updated.usageCount;
}

export async function seedDefaultRebuttals(): Promise<number> {
  let upserted = 0;

  for (const item of DEFAULT_REBUTTALS) {
    const existing = await prisma.rebuttal.findFirst({ where: { title: item.title } });
    if (existing) {
      await prisma.rebuttal.update({
        where: { id: existing.id },
        data: {
          tags: item.tags,
          script: item.script,
          complianceNote: item.complianceNote ?? null,
        },
      });
    } else {
      await prisma.rebuttal.create({
        data: {
          title: item.title,
          tags: item.tags,
          script: item.script,
          complianceNote: item.complianceNote ?? null,
        },
      });
    }
    upserted += 1;
  }

  return upserted;
}

export function formatRebuttalForPrompt(rebuttal: RebuttalMatch): string {
  const lines = [
    `Objection matched: ${rebuttal.title} (tag: ${rebuttal.matchedTag})`,
    "APPROVED REBUTTAL SCRIPT:",
    rebuttal.script,
  ];

  if (rebuttal.complianceNote) {
    lines.push(`Compliance note: ${rebuttal.complianceNote}`);
  }

  return lines.join("\n");
}
