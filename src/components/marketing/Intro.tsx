"use client";

import { useScrollReveal } from "@/hooks/useScrollReveal";
import { CountUp } from "./CountUp";

export function Intro() {
  const ref = useScrollReveal<HTMLElement>();

  return (
    <section className="intro marketing-section" id="about" ref={ref}>
      <div className="wrap intro-grid">
        <div className="reveal">
          <span className="eyebrow">What is Rankhackers.io?</span>
          <h2>
            Your best closer, <em>cloned and automated.</em>
          </h2>
          <p>
            Top earners don&apos;t win because they message more people — they win because they never
            drop a lead and always know what to say. Most distributors burn out doing the opposite:
            manual DMs, slow follow-up, leads gone cold.
          </p>
          <p>
            Rankhackers.io gives every rep on your team an AI agent trained on your products and your
            story. It greets the prospect, qualifies them, routes them to <strong>buy</strong> or{" "}
            <strong>join</strong>, and keeps warming the maybes — so your pipeline grows even on the
            days you log off.
          </p>
        </div>
        <div className="stat-box reveal">
          <div className="s">
            <CountUp target={92} suffix="%" />
            <span>of MLM prospects are lost to slow or no follow-up</span>
          </div>
          <div className="s">
            <b>5 min</b>
            <span>response window where leads are 8× more likely to convert</span>
          </div>
          <div className="s">
            <b>1 QR</b>
            <span>powers your whole funnel — landing page to live chat</span>
          </div>
          <div className="s">
            <b>∞</b>
            <span>conversations handled at once, in your voice</span>
          </div>
        </div>
      </div>
    </section>
  );
}
