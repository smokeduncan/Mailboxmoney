
import { getDefaultSponsorRep, getRepBySlug } from "@/lib/rep";

export async function resolveSponsorUserId(repSlug?: string | null): Promise<string | null> {
  if (repSlug) {
    const rep = await getRepBySlug(repSlug);
    if (rep) return rep.userId;
  }

  const defaultSponsor = await getDefaultSponsorRep();
  return defaultSponsor?.userId ?? null;
}
