"use client";

import Image from "next/image";
import { useState } from "react";

type QrManagementPanelProps = {
  repSlug: string;
  funnelUrl: string;
  qrUrl: string;
};

export function QrManagementPanel({ repSlug, funnelUrl, qrUrl }: QrManagementPanelProps) {
  const [copied, setCopied] = useState(false);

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
    <section className="dashboard-panel">
      <h2>QR & funnel link</h2>
      <div className="dashboard-qr-row">
        <div className="dashboard-qr-preview">
          <Image src={qrUrl} alt={`QR code for ${repSlug}`} width={104} height={104} unoptimized />
        </div>
        <div style={{ flex: 1, minWidth: 240 }}>
          <p className="dashboard-empty" style={{ marginBottom: 12 }}>
            Share this QR or link to route prospects into your grounded funnel.
          </p>
          <div className="dashboard-copy-row">
            <input readOnly value={funnelUrl} aria-label="Funnel URL" />
            <button type="button" className="dashboard-btn" onClick={() => void copyLink()}>
              {copied ? "Copied" : "Copy link"}
            </button>
            <a className="dashboard-btn dashboard-btn-primary" href={qrUrl} download={`rankhackers-${repSlug}.png`}>
              Download QR
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
