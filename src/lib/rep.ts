import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

const repWithUserInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      sponsorId: true,
      sponsor: {
        select: {
          id: true,
          name: true,
          profile: {
            select: {
              slug: true,
              displayName: true,
            },
          },
        },
      },
      _count: {
        select: { downline: true },
      },
    },
  },
} satisfies Prisma.RepProfileInclude;

type RepProfileRow = Prisma.RepProfileGetPayload<{ include: typeof repWithUserInclude }>;

export type RepProfileView = {
  id: string;
  slug: string;
  displayName: string;
  story: string | null;
  qrCodeUrl: string | null;
  userId: string;
  userName: string;
  userEmail: string;
  sponsor: {
    userId: string;
    name: string;
    slug: string | null;
    displayName: string | null;
  } | null;
  downlineCount: number;
};

export type RepDownlineMember = {
  userId: string;
  name: string;
  slug: string;
  displayName: string;
};

export function normalizeRepSlug(slug: string): string | null {
  const normalized = slug.trim().toLowerCase();
  return normalized.length > 0 ? normalized : null;
}

function mapRepProfile(profile: RepProfileRow): RepProfileView {
  const sponsorProfile = profile.user.sponsor?.profile;

  return {
    id: profile.id,
    slug: profile.slug,
    displayName: profile.displayName,
    story: profile.story,
    qrCodeUrl: profile.qrCodeUrl,
    userId: profile.userId,
    userName: profile.user.name,
    userEmail: profile.user.email,
    sponsor: profile.user.sponsor
      ? {
          userId: profile.user.sponsor.id,
          name: profile.user.sponsor.name,
          slug: sponsorProfile?.slug ?? null,
          displayName: sponsorProfile?.displayName ?? null,
        }
      : null,
    downlineCount: profile.user._count.downline,
  };
}

/** Resolve a rep by public funnel slug. Returns null when unknown. */
export async function getRepBySlug(slug: string): Promise<RepProfileView | null> {
  const normalized = normalizeRepSlug(slug);
  if (!normalized) return null;

  const profile = await prisma.repProfile.findUnique({
    where: { slug: normalized },
    include: repWithUserInclude,
  });

  if (!profile) return null;

  return mapRepProfile(profile);
}

/** v1 default sponsor — Benjamin Smokovich unless env overrides slug. */
export async function getDefaultSponsorRep(): Promise<RepProfileView | null> {
  return getRepBySlug(env.defaultSponsorSlug);
}

/** Resolve rep from slug, falling back to the default sponsor. */
export async function resolveRepBySlug(slug?: string | null): Promise<RepProfileView | null> {
  if (slug) {
    const rep = await getRepBySlug(slug);
    if (rep) return rep;
  }

  return getDefaultSponsorRep();
}

/** Direct downline reps for a given slug (one level). */
export async function getRepDownline(slug: string): Promise<RepDownlineMember[] | null> {
  const rep = await getRepBySlug(slug);
  if (!rep) return null;

  const downline = await prisma.user.findMany({
    where: { sponsorId: rep.userId },
    include: {
      profile: {
        select: {
          slug: true,
          displayName: true,
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return downline
    .filter((member): member is typeof member & { profile: NonNullable<typeof member.profile> } =>
      Boolean(member.profile),
    )
    .map((member) => ({
      userId: member.id,
      name: member.name,
      slug: member.profile.slug,
      displayName: member.profile.displayName,
    }));
}
