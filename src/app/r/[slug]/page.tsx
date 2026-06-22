import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FunnelLanding } from "@/components/funnel/FunnelLanding";
import { getRepBySlug } from "@/lib/rep";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const rep = await getRepBySlug(slug);

  if (!rep) {
    return {
      title: "Funnel not found — Rankhackers.io",
    };
  }

  return {
    title: `${rep.displayName}'s AI Funnel — Rankhackers.io`,
    description: `Chat with ${rep.displayName}'s Rank Assistant — product info, business signup, and compliant follow-up.`,
  };
}

export default async function FunnelPage({ params }: PageProps) {
  const { slug } = await params;
  const rep = await getRepBySlug(slug);

  if (!rep) {
    notFound();
  }

  return <FunnelLanding rep={rep} />;
}
