import { cookies, headers } from "next/headers";
import { getRepBySlug, normalizeRepSlug } from "@/lib/rep";
export const DASHBOARD_SESSION_COOKIE = "rh_dashboard_session";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7;

export type DashboardSession = {
  repSlug: string;
  displayName: string;
};

function dashboardAccessToken(): string {
  return process.env.DASHBOARD_ACCESS_TOKEN?.trim() ?? "";
}

export function isDashboardAccessTokenValid(token: string | undefined | null): boolean {
  const required = dashboardAccessToken();
  if (!required) return true;
  return token?.trim() === required;
}

export async function createDashboardSession(repSlug: string): Promise<DashboardSession | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const cookieStore = await cookies();
  cookieStore.set(DASHBOARD_SESSION_COOKIE, rep.slug, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  });

  return { repSlug: rep.slug, displayName: rep.displayName };
}

export async function clearDashboardSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(DASHBOARD_SESSION_COOKIE);
}

export async function getDashboardSession(): Promise<DashboardSession | null> {
  const cookieStore = await cookies();
  const repSlug = normalizeRepSlug(cookieStore.get(DASHBOARD_SESSION_COOKIE)?.value ?? "");
  if (!repSlug) return null;

  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  return { repSlug: rep.slug, displayName: rep.displayName };
}

/** Bearer dashboard token + X-Rep-Slug (Hermes / automation). */
export async function getDashboardSessionFromBearerHeaders(): Promise<DashboardSession | null> {
  let headerStore: Awaited<ReturnType<typeof headers>>;
  try {
    headerStore = await headers();
  } catch {
    return null;
  }

  const authHeader = headerStore.get("authorization") ?? "";
  const repSlug = normalizeRepSlug(headerStore.get("x-rep-slug") ?? "");

  if (!authHeader.toLowerCase().startsWith("bearer ") || !repSlug) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!isDashboardAccessTokenValid(token)) {
    return null;
  }

  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  return { repSlug: rep.slug, displayName: rep.displayName };
}

/** Cookie session first; else Bearer dashboard token + X-Rep-Slug (Hermes / automation). */
export async function getDashboardSessionForApiRequest(): Promise<DashboardSession | null> {
  const bearerSession = await getDashboardSessionFromBearerHeaders();
  if (bearerSession) return bearerSession;

  return getDashboardSession();
}
