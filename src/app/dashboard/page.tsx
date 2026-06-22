import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getDashboardSession } from "@/lib/dashboard-auth";
import { getDashboardQrInfo } from "@/lib/dashboard/panels";
import "@/styles/dashboard.css";

export const metadata = {
  title: "Master Dashboard — Rankhackers.io",
  robots: { index: false, follow: false },
};

export default async function DashboardPage() {
  const session = await getDashboardSession();
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  const { funnelUrl, qrUrl } = getDashboardQrInfo(session.repSlug);

  return <DashboardShell session={session} funnelUrl={funnelUrl} qrUrl={qrUrl} />;
}
