import { prisma } from "@/lib/db";
import { getRepBySlug } from "@/lib/rep";
import {
  countRankUps,
  loadConversionsForUsers,
  loadConversionsForUsersSince,
  ROLLING_PERIOD_BUSINESS_DAYS,
  rollupConversions,
  startOfRollingPeriod,
} from "@/lib/dashboard/metrics";
import { collectOrgUserIds } from "@/lib/dashboard/tree";

export type DashboardKpis = {
  repSlug: string;
  displayName: string;
  signups: number;
  signupsMtd: number;
  volumeMtd: number;
  saleValueMtd: number;
  rollingPeriodDays: number;
  rollingPeriodStart: string;
  rankUps: number;
  activeLeads: number;
  updatedAt: string;
};

export async function getDashboardKpis(repSlug: string): Promise<DashboardKpis | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const orgUserIds = await collectOrgUserIds(rep.userId);
  const rollingPeriodStart = startOfRollingPeriod();

  const [allConversions, rollingConversions, activeLeads] = await Promise.all([
    loadConversionsForUsers(orgUserIds),
    loadConversionsForUsersSince(orgUserIds, rollingPeriodStart),
    prisma.funnelSession.count({
      where: {
        repProfile: { userId: { in: orgUserIds } },
        status: { in: ["active", "nurture"] },
      },
    }),
  ]);

  const totals = rollupConversions(allConversions);
  const rolling = rollupConversions(rollingConversions);

  const downlineUsers = await prisma.user.findMany({
    where: { sponsorId: { in: orgUserIds } },
    select: { id: true },
  });

  const downlineMetrics = await Promise.all(
    downlineUsers.map(async (user) => {
      const conversions = await loadConversionsForUsers([user.id]);
      return rollupConversions(conversions);
    }),
  );

  return {
    repSlug: rep.slug,
    displayName: rep.displayName,
    signups: totals.signups,
    signupsMtd: rolling.signups,
    volumeMtd: rolling.volume,
    saleValueMtd: rolling.saleValue,
    rollingPeriodDays: ROLLING_PERIOD_BUSINESS_DAYS,
    rollingPeriodStart: rollingPeriodStart.toISOString(),
    rankUps: countRankUps(downlineMetrics),
    activeLeads,
    updatedAt: new Date().toISOString(),
  };
}
