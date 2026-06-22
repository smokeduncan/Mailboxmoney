import Link from "next/link";
import type { RepProfileView } from "@/lib/rep";
import { buildFunnelUrl } from "@/lib/qr";
import { ChevronLogo } from "@/components/marketing/ChevronLogo";
import { ChatShell } from "./ChatShell";
import { QrShareCard } from "./QrShareCard";

type FunnelLandingProps = {
  rep: RepProfileView;
};

export function FunnelLanding({ rep }: FunnelLandingProps) {
  const funnelUrl = buildFunnelUrl(rep.slug) ?? `/r/${rep.slug}`;

  return (
    <div className="funnel-page">
      <header className="funnel-header">
        <Link href="/" className="brand funnel-brand">
          <ChevronLogo />
          <b>Rankhackers</b>
          <i>.io</i>
        </Link>
        <span className="funnel-rep-pill">{rep.displayName}</span>
      </header>

      <main className="funnel-main">
        <div className="funnel-intro">
          <p className="funnel-kicker">Your AI funnel</p>
          <h1>Meet {rep.displayName}&apos;s Rank Assistant</h1>
          {rep.story ? <p className="funnel-story">{rep.story}</p> : null}
          <p className="funnel-lead">
            Scan the QR, copy the link, or start chatting — grounded answers, no hype, built for
            network marketers.
          </p>
        </div>

        <div className="funnel-grid">
          <ChatShell repSlug={rep.slug} repDisplayName={rep.displayName} />
          <QrShareCard slug={rep.slug} funnelUrl={funnelUrl} displayName={rep.displayName} />
        </div>
      </main>

      <footer className="funnel-footer">
        <p>Powered by Rankhackers.io — compliant AI growth for your downline.</p>
        {rep.sponsor?.displayName ? (
          <p className="funnel-sponsor">
            Sponsored by{" "}
            {rep.sponsor.slug ? (
              <Link href={`/r/${rep.sponsor.slug}`}>{rep.sponsor.displayName}</Link>
            ) : (
              rep.sponsor.displayName
            )}
          </p>
        ) : null}
      </footer>
    </div>
  );
}
