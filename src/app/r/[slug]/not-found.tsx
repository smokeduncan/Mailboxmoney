import Link from "next/link";
import { ChevronLogo } from "@/components/marketing/ChevronLogo";

export default function FunnelNotFound() {
  return (
    <div className="funnel-page funnel-not-found">
      <header className="funnel-header">
        <Link href="/" className="brand funnel-brand">
          <ChevronLogo />
          <b>Rankhackers</b>
          <i>.io</i>
        </Link>
      </header>

      <main className="funnel-main funnel-not-found-main">
        <p className="funnel-kicker">Funnel not found</p>
        <h1>This rep link isn&apos;t active yet</h1>
        <p className="funnel-lead">
          The slug may be mistyped, or the rep profile hasn&apos;t been set up. Try the default
          sponsor funnel or head back to Rankhackers.io.
        </p>
        <div className="funnel-not-found-actions">
          <Link className="funnel-btn primary" href="/r/benjamin-smokovich">
            Open default funnel
          </Link>
          <Link className="funnel-btn secondary" href="/">
            Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}
