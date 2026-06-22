"use client";

import { useHeroEntrance } from "@/hooks/useHeroEntrance";
import { useEffect, useState } from "react";
import { ChevronLogo } from "./ChevronLogo";

const headlines = [
  { line1: "Stop chasing prospects.", line2: "Let AI close them.", italic: true },
  { line1: "Your funnel never sleeps.", line2: "Even when you do.", italic: true },
  { line1: "One QR code.", line2: "A whole team, built.", italic: true },
];

function QrCodeArt() {
  return (
    <svg className="qr" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="100" height="100" fill="#fff" />
      <g fill="#0A0E15">
        <rect x="6" y="6" width="26" height="26" />
        <rect x="12" y="12" width="14" height="14" fill="#fff" />
        <rect x="16" y="16" width="6" height="6" fill="#0A0E15" />
        <rect x="68" y="6" width="26" height="26" />
        <rect x="74" y="12" width="14" height="14" fill="#fff" />
        <rect x="78" y="16" width="6" height="6" fill="#0A0E15" />
        <rect x="6" y="68" width="26" height="26" />
        <rect x="12" y="74" width="14" height="14" fill="#fff" />
        <rect x="16" y="78" width="6" height="6" fill="#0A0E15" />
        <rect x="40" y="6" width="6" height="6" />
        <rect x="52" y="6" width="6" height="6" />
        <rect x="40" y="18" width="6" height="6" />
        <rect x="6" y="40" width="6" height="6" />
        <rect x="18" y="40" width="6" height="6" />
        <rect x="30" y="40" width="6" height="6" />
        <rect x="42" y="40" width="6" height="6" />
        <rect x="54" y="40" width="6" height="6" />
        <rect x="66" y="40" width="6" height="6" />
        <rect x="78" y="40" width="6" height="6" />
        <rect x="90" y="40" width="4" height="6" />
        <rect x="40" y="52" width="6" height="6" />
        <rect x="52" y="52" width="6" height="6" />
        <rect x="64" y="52" width="6" height="6" />
        <rect x="78" y="52" width="6" height="6" />
        <rect x="40" y="64" width="6" height="6" />
        <rect x="58" y="64" width="6" height="6" />
        <rect x="70" y="64" width="6" height="6" />
        <rect x="88" y="64" width="6" height="6" />
        <rect x="40" y="76" width="6" height="6" />
        <rect x="52" y="82" width="6" height="6" />
        <rect x="64" y="76" width="6" height="6" />
        <rect x="76" y="82" width="6" height="6" />
        <rect x="88" y="76" width="6" height="6" />
      </g>
    </svg>
  );
}

export function Hero() {
  const { ref, entered, heroClassName } = useHeroEntrance();
  const [index, setIndex] = useState(0);
  const [headlineVisible, setHeadlineVisible] = useState(true);

  useEffect(() => {
    if (!entered) return;

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduceMotion) return;

    const interval = window.setInterval(() => {
      setHeadlineVisible(false);
      window.setTimeout(() => {
        setIndex((current) => (current + 1) % headlines.length);
        setHeadlineVisible(true);
      }, 480);
    }, 4400);

    return () => window.clearInterval(interval);
  }, [entered]);

  const headline = headlines[index];

  return (
    <header className={`hero ${heroClassName}`.trim()} ref={ref}>
      <div className="hero-aurora" aria-hidden="true">
        <span className="b1" />
        <span className="b2" />
        <span className="b3" />
        <span className="b4" />
        <span className="b5" />
      </div>
      <div className="hero-veil" aria-hidden="true" />
      <div className="wrap hero-in">
        <div className="hero-copy">
          <span className="eyebrow">AI lead engine for network marketers</span>
          <div className="hero-headline">
            <h1
              id="heroHead"
              className={headlineVisible ? "is-visible" : "is-exiting"}
              aria-live="polite"
            >
              {headline.line1}
              <br />
              {headline.italic ? <em>{headline.line2}</em> : headline.line2}
            </h1>
          </div>
          <p className="lede">
            Rankhackers.io turns a single QR code into a 24/7 AI recruiter — qualifying leads,
            answering objections, signing customers and reps under you, and following up with the
            fence-sitters automatically.
          </p>
          <div className="hero-cta">
            <a href="#cta" className="btn btn-primary">
              Get your AI funnel
              <span className="btn-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M4 12h15M13 6l6 6-6 6" />
                </svg>
              </span>
            </a>
            <a href="#how" className="btn btn-ghost">
              See how it works
            </a>
          </div>
          <div className="trust">
            <div>
              <b>24/7</b>
              AI that never sleeps
            </div>
            <div>
              <b>3.4×</b>
              avg. lead-to-signup lift
            </div>
            <div>
              <b>0</b>
              cold DMs sent by you
            </div>
          </div>
        </div>

        <div className="hero-art">
          <div className="phone">
            <div className="phone-inner">
              <div className="phone-top">
                <ChevronLogo />
                <span className="t">Rank Assistant</span>
                <span className="live">● LIVE</span>
              </div>
              <div className="chat">
                <div className="bub ai">
                  <small>AI</small>
                  Hey Marcus 👋 saw you scanned the code — curious about the product, or the income
                  side?
                </div>
                <div className="bub me">Honestly both, but I&apos;m skeptical about these things</div>
                <div className="bub ai">
                  <small>AI</small>
                  Totally fair. Quick question — are you looking to feel better day-to-day, or build
                  something on the side? I&apos;ll point you to exactly what fits.
                </div>
                <div className="typing" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            </div>
          </div>
          <div className="qr-card">
            <div className="qr-float">
              <div className="qr-visual" aria-label="QR code preview">
                <span className="qr-pulse-ring" aria-hidden="true" />
                <QrCodeArt />
                <span className="qr-scan-line" aria-hidden="true" />
              </div>
              <p>
                Scan → meet your
                <br />
                AI in seconds
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
