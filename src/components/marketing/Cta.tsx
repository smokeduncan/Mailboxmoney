"use client";

import { useScrollReveal } from "@/hooks/useScrollReveal";

export function Cta() {
  const ref = useScrollReveal<HTMLElement>();

  return (
    <section className="cta" ref={ref}>
      <div className="wrap">
        <div className="cta-box reveal" id="cta">
          <div className="glow" aria-hidden="true" />
          <h2>
            Your AI recruiter is <em>ready to work.</em>
          </h2>
          <p>
            Spin up your QR funnel, train it on your products in minutes, and let it start closing
            while you build relationships. No code, no cold DMs.
          </p>
          <div className="hero-cta">
            <a href="#" className="btn btn-green">
              Start free
              <span className="btn-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M4 12h15M13 6l6 6-6 6" />
                </svg>
              </span>
            </a>
            <a href="#" className="btn btn-ghost">
              Book a demo
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
