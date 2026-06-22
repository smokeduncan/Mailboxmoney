import type { FunnelSessionStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getRepBySlug } from "@/lib/rep";
import { collectOrgUserIds } from "@/lib/dashboard/tree";

export type LeadRecord = {
  id: string;
  repSlug: string;
  repDisplayName: string;
  status: FunnelSessionStatus;
  intent: string | null;
  phone: string | null;
  messageCount: number;
  lastMessage: string | null;
  lastMessageAt: string | null;
  nextFollowUpAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LeadListResult = {
  repSlug: string;
  leads: LeadRecord[];
  updatedAt: string;
};

const UPDATABLE_STATUSES: FunnelSessionStatus[] = ["active", "nurture", "converted", "closed"];

export function isLeadStatus(value: string): value is FunnelSessionStatus {
  return UPDATABLE_STATUSES.includes(value as FunnelSessionStatus);
}

export async function listDashboardLeads(repSlug: string): Promise<LeadListResult | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const orgUserIds = await collectOrgUserIds(rep.userId);
  const profiles = await prisma.repProfile.findMany({
    where: { userId: { in: orgUserIds } },
    select: { id: true, slug: true, displayName: true },
  });

  const profileIds = profiles.map((profile) => profile.id);
  if (profileIds.length === 0) {
    return { repSlug: rep.slug, leads: [], updatedAt: new Date().toISOString() };
  }

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));

  const sessions = await prisma.funnelSession.findMany({
    where: { repProfileId: { in: profileIds } },
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { content: true, createdAt: true },
      },
      followUpJobs: {
        where: { status: "pending" },
        orderBy: { scheduledAt: "asc" },
        take: 1,
        select: { scheduledAt: true },
      },
      _count: { select: { messages: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  const leads: LeadRecord[] = sessions.map((session) => {
    const profile = profileById.get(session.repProfileId);
    const lastMessage = session.messages[0];

    return {
      id: session.id,
      repSlug: profile?.slug ?? rep.slug,
      repDisplayName: profile?.displayName ?? rep.displayName,
      status: session.status,
      intent: session.intent,
      phone: session.phone,
      messageCount: session._count.messages,
      lastMessage: lastMessage?.content ?? null,
      lastMessageAt: lastMessage?.createdAt.toISOString() ?? null,
      nextFollowUpAt: session.followUpJobs[0]?.scheduledAt.toISOString() ?? null,
      createdAt: session.createdAt.toISOString(),
      updatedAt: session.updatedAt.toISOString(),
    };
  });

  return {
    repSlug: rep.slug,
    leads,
    updatedAt: new Date().toISOString(),
  };
}

export async function updateLeadStatus(
  repSlug: string,
  sessionId: string,
  status: FunnelSessionStatus,
): Promise<LeadRecord | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const orgUserIds = await collectOrgUserIds(rep.userId);
  const profiles = await prisma.repProfile.findMany({
    where: { userId: { in: orgUserIds } },
    select: { id: true, slug: true, displayName: true },
  });
  const profileIds = profiles.map((profile) => profile.id);

  const existing = await prisma.funnelSession.findFirst({
    where: {
      id: sessionId,
      repProfileId: { in: profileIds },
    },
  });

  if (!existing) return null;

  const updated = await prisma.funnelSession.update({
    where: { id: sessionId },
    data: { status },
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { content: true, createdAt: true },
      },
      followUpJobs: {
        where: { status: "pending" },
        orderBy: { scheduledAt: "asc" },
        take: 1,
        select: { scheduledAt: true },
      },
      _count: { select: { messages: true } },
    },
  });

  const profile = profiles.find((item) => item.id === updated.repProfileId);
  const lastMessage = updated.messages[0];

  return {
    id: updated.id,
    repSlug: profile?.slug ?? rep.slug,
    repDisplayName: profile?.displayName ?? rep.displayName,
    status: updated.status,
    intent: updated.intent,
    phone: updated.phone,
    messageCount: updated._count.messages,
    lastMessage: lastMessage?.content ?? null,
    lastMessageAt: lastMessage?.createdAt.toISOString() ?? null,
    nextFollowUpAt: updated.followUpJobs[0]?.scheduledAt.toISOString() ?? null,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}
