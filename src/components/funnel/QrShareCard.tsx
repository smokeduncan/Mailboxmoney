"use client";

import { useState } from "react";

type QrShareCardProps = {
  slug: string;
  funnelUrl: string;
  displayName: string;
};

export function QrShareCard({ slug, funnelUrl, displayName }: QrShareCardProps) {
  const [copied, setCopied] = useState(false);
  const qrSrc = `/api/qr/${slug}`;
  const downloadName = `rankhackers-${slug}.png`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(funnelUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="funnel-qr-card" aria-label="Share funnel">
      <div className="funnel-qr-visual">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qrSrc} alt={`QR code for ${displayName}'s Rankhackers funnel`} width={220} height={240} />
      </div>
      <p className="funnel-qr-caption">
        Scan or share
        <br />
        <strong>{displayName}</strong>&apos;s funnel
      </p>
      <p className="funnel-qr-url">{funnelUrl}</p>
      <div className="funnel-qr-actions">
        <button type="button" className="funnel-btn secondary" onClick={copyLink}>
          {copied ? "Copied!" : "Copy link"}
        </button>
        <a className="funnel-btn primary" href={qrSrc} download={downloadName}>
          Download QR
        </a>
      </div>
    </section>
  );
}
