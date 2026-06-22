"use server";

import { redirect } from "next/navigation";
import { createDashboardSession, isDashboardAccessTokenValid } from "@/lib/dashboard-auth";

function safeNextPath(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") return "/dashboard";
  const nextPath = value.trim();
  if (!nextPath.startsWith("/") || nextPath.startsWith("//")) return "/dashboard";
  return nextPath;
}

function redirectToLogin(error: string, nextPath: string): never {
  const params = new URLSearchParams({ error, next: nextPath });
  redirect(`/login?${params.toString()}`);
}

export async function loginDashboard(formData: FormData): Promise<void> {
  const nextPath = safeNextPath(formData.get("next"));
  const repSlug = String(formData.get("repSlug") ?? "").trim();
  const accessToken = String(formData.get("accessToken") ?? "").trim();

  if (!isDashboardAccessTokenValid(accessToken)) {
    redirectToLogin("invalid-token", nextPath);
  }

  if (!repSlug) {
    redirectToLogin("missing-rep", nextPath);
  }

  const session = await createDashboardSession(repSlug);
  if (!session) {
    redirectToLogin("rep-not-found", nextPath);
  }

  redirect(nextPath);
}
