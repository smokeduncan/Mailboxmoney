import { prisma } from "@/lib/db";
import { getRepBySlug } from "@/lib/rep";
import {
  loadConversionsForUsers,
  loadSessionCountsByRepProfile,
  mergeSessionCounts,
  rollupConversions,
} from "@/lib/dashboard/metrics";

export type TeamTreeNode = {
  userId: string;
  slug: string;
  displayName: string;
  metrics: {
    signups: number;
    volume: number;
    saleValue: number;
    leads: number;
  };
  children: TeamTreeNode[];
};

export type TeamTreeResult = {
  repSlug: string;
  displayName: string;
  root: TeamTreeNode;
  updatedAt: string;
};

type UserWithProfile = {
  id: string;
  name: string;
  profile: {
    id: string;
    slug: string;
    displayName: string;
  } | null;
};

export async function collectOrgUserIds(rootUserId: string): Promise<string[]> {
  const ids = new Set<string>([rootUserId]);
  let frontier = [rootUserId];

  while (frontier.length > 0) {
    const children = await prisma.user.findMany({
      where: { sponsorId: { in: frontier } },
      select: { id: true },
    });

    frontier = [];
    for (const child of children) {
      if (!ids.has(child.id)) {
        ids.add(child.id);
        frontier.push(child.id);
      }
    }
  }

  return [...ids];
}

async function loadDirectDownline(userId: string): Promise<UserWithProfile[]> {
  return prisma.user.findMany({
    where: { sponsorId: userId },
    include: {
      profile: {
        select: {
          id: true,
          slug: true,
          displayName: true,
        },
      },
    },
    orderBy: { name: "asc" },
  });
}

async function buildTreeNode(user: UserWithProfile): Promise<TeamTreeNode | null> {
  if (!user.profile) return null;

  const [conversions, childrenUsers, sessionCountMap] = await Promise.all([
    loadConversionsForUsers([user.id]),
    loadDirectDownline(user.id),
    loadSessionCountsByRepProfile([user.profile.id]),
  ]);

  const childNodes = (
    await Promise.all(childrenUsers.map((child) => buildTreeNode(child)))
  ).filter((node): node is TeamTreeNode => node !== null);

  const metrics = mergeSessionCounts(
    rollupConversions(conversions),
    sessionCountMap.get(user.profile.id) ?? 0,
  );

  return {
    userId: user.id,
    slug: user.profile.slug,
    displayName: user.profile.displayName,
    metrics,
    children: childNodes,
  };
}

export async function getTeamTree(repSlug: string): Promise<TeamTreeResult | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const rootUser = await prisma.user.findUnique({
    where: { id: rep.userId },
    include: {
      profile: {
        select: {
          id: true,
          slug: true,
          displayName: true,
        },
      },
    },
  });

  if (!rootUser?.profile) return null;

  const root = await buildTreeNode(rootUser);
  if (!root) return null;

  return {
    repSlug: rep.slug,
    displayName: rep.displayName,
    root,
    updatedAt: new Date().toISOString(),
  };
}
