import type { Conversion, FunnelSession } from "@prisma/client";
import { prisma } from "@/lib/db";

export type NodeMetrics = {
  signups: number;
  volume: number;
  saleValue: number;
  leads: number;
};

export type ConversionRollup = NodeMetrics & {
  purchases: number;
  nurture: number;
};

export const EMPTY_METRICS: NodeMetrics = {
  signups: 0,
  volume: 0,
  saleValue: 0,
  leads: 0,
};

export const ROLLING_PERIOD_BUSINESS_DAYS = 35;

/** @deprecated Use startOfRollingPeriod for dashboard KPI windows. */
export function startOfMonth(date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * Start of the rolling KPI window: the oldest day in the last N non-Sunday days
 * (Sundays are excluded from the count — "Sundays off").
 */
export function startOfRollingPeriod(
  endDate = new Date(),
  businessDays = ROLLING_PERIOD_BUSINESS_DAYS,
): Date {
  const cursor = new Date(endDate);
  cursor.setHours(0, 0, 0, 0);

  let counted = 0;

  while (counted < businessDays) {
    if (cursor.getDay() !== 0) {
      counted += 1;
    }

    if (counted < businessDays) {
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  return cursor;
}

export function isSunday(date: Date): boolean {
  return date.getDay() === 0;
}

export function rollupConversions(conversions: Conversion[]): ConversionRollup {
  const rollup: ConversionRollup = {
    ...EMPTY_METRICS,
    purchases: 0,
    nurture: 0,
  };

  for (const conversion of conversions) {
    switch (conversion.type) {
      case "signup":
        rollup.signups += 1;
        break;
      case "purchase":
        rollup.purchases += 1;
        rollup.saleValue += conversion.amount ?? 0;
        rollup.volume += conversion.volume ?? conversion.amount ?? 0;
        break;
      case "lead":
        rollup.leads += 1;
        break;
      case "nurture":
        rollup.nurture += 1;
        break;
      case "book_call":
        rollup.leads += 1;
        break;
      default:
        break;
    }

    if (conversion.type !== "purchase" && conversion.volume) {
      rollup.volume += conversion.volume;
    }
  }

  return rollup;
}

export function countRankUps(nodes: Array<{ signups: number }>, threshold = 10): number {
  return nodes.filter((node) => node.signups >= threshold).length;
}

export async function loadConversionsForUsers(userIds: string[]): Promise<Conversion[]> {
  if (userIds.length === 0) return [];

  return prisma.conversion.findMany({
    where: { sponsorId: { in: userIds } },
    orderBy: { createdAt: "desc" },
  });
}

export async function loadConversionsForUsersSince(
  userIds: string[],
  since: Date,
): Promise<Conversion[]> {
  if (userIds.length === 0) return [];

  return prisma.conversion.findMany({
    where: {
      sponsorId: { in: userIds },
      createdAt: { gte: since },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function loadSessionCountsByRepProfile(
  repProfileIds: string[],
): Promise<Map<string, number>> {
  if (repProfileIds.length === 0) return new Map();

  const rows = await prisma.funnelSession.groupBy({
    by: ["repProfileId"],
    where: { repProfileId: { in: repProfileIds } },
    _count: { _all: true },
  });

  return new Map(rows.map((row) => [row.repProfileId, row._count._all]));
}

export function mergeSessionCounts(
  metrics: NodeMetrics,
  sessionCount: number,
): NodeMetrics {
  return {
    ...metrics,
    leads: Math.max(metrics.leads, sessionCount),
  };
}

export type FunnelSessionWithRep = FunnelSession & {
  repProfile: {
    slug: string;
    displayName: string;
  };
  messages: Array<{ content: string; role: string; createdAt: Date }>;
  _count: { messages: number };
};
