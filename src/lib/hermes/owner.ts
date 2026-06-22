import { prisma } from "@/lib/db";
import { getRepBySlug } from "@/lib/rep";

type HermesOwnerLookupUser = {
  id: string;
  role: string;
  sponsorId: string | null;
};

export async function resolveHermesOwnerUserId(repSlug: string): Promise<string | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  let currentUserId: string | null = rep.userId;

  while (currentUserId) {
    const user: HermesOwnerLookupUser | null = await prisma.user.findUnique({
      where: { id: currentUserId },
      select: { id: true, role: true, sponsorId: true },
    });

    if (!user) return null;
    if (user.role === "OWNER") return user.id;

    currentUserId = user.sponsorId;
  }

  return rep.userId;
}

export async function canManageHermesAuthorization(repSlug: string): Promise<boolean> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return false;

  const user = await prisma.user.findUnique({
    where: { id: rep.userId },
    select: { role: true },
  });

  return user?.role === "OWNER";
}
