"use client";

import { CountUp } from "@/components/marketing/CountUp";
import type { ReactNode } from "react";

/* ---------------------------------- hero --------------------------------- */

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

function SplitWords({ text, baseDelay = 0 }: { text: string; baseDelay?: number }) {
  return (
    <>
      {text.split(" ").map((word, index) => (
        <span className="cine-word" key={`${word}-${index}`}>
          <span className="cine-word-in" style={{ animationDelay: `${baseDelay + index * 70}ms` }}>
            {word}
          </span>{" "}
        </span>
      ))}
    </>
  );
}

export function HeroScene() {
  return (
    <header className="cine-hero" data-scene>
      <div className="cine-hero-inner">
        <p className="cine-eyebrow cine-fade" style={{ animationDelay: "200ms" }}>
          AI lead engine for network marketers
        </p>
        <h1 className="cine-display" aria-label="Stop chasing prospects. Let AI close them.">
          <span className="cine-line">
            <SplitWords text="Stop chasing prospects." baseDelay={350} />
          </span>
          <span className="cine-line">
            <em>
              <SplitWords text="Let AI close them." baseDelay={750} />
            </em>
          </span>
        </h1>
        <p className="cine-lede cine-fade" style={{ animationDelay: "1100ms" }}>
          One QR code becomes a 24/7 recruiter — qualifying, answering, closing, and following up
          while you live your life.
        </p>
        <div className="cine-hero-cta cine-fade" style={{ animationDelay: "1300ms" }}>
          <a href="#cta" className="btn btn-primary" data-cursor>
            Get your AI funnel
            <span className="btn-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M4 12h15M13 6l6 6-6 6" />
              </svg>
            </span>
          </a>
          <a href="#how" className="btn btn-ghost" data-cursor>
            Enter the experience
          </a>
        </div>
      </div>

      <div className="cine-hero-qr cine-fade" style={{ animationDelay: "1500ms" }} aria-hidden="true">
        <div className="qr-visual">
          <QrCodeArt />
          <span className="qr-scan-line" />
        </div>
        <span>scan → close</span>
      </div>

      <div className="cine-scroll-cue cine-fade" style={{ animationDelay: "1800ms" }} aria-hidden="true">
        <span className="cine-scroll-line" />
        scroll
      </div>
    </header>
  );
}

/* ------------------------------- manifesto ------------------------------- */

const manifestoLines = [
  "Every scan starts a conversation.",
  "Every conversation is handled.",
  "Every close lands under you.",
];

const steps = ["The Hook", "The AI", "The Route", "The Follow-up", "The Dashboard"];

export function ManifestoScene() {
  return (
    <section className="cine-manifesto" id="how" data-scene>
      <div className="cine-sticky">
        <div className="cine-manifesto-lines">
          {manifestoLines.map((line, index) => (
            <p className="cine-manifesto-line" style={{ "--i": index } as React.CSSProperties} key={line}>
              {line}
            </p>
          ))}
        </div>
        <ol className="cine-steps" aria-label="How it works">
          {steps.map((step, index) => (
            <li key={step}>
              <i>{String(index + 1).padStart(2, "0")}</i>
              {step}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* -------------------------------- chapters ------------------------------- */

type Chapter = {
  index: string;
  kicker: string;
  title: string;
  copy: string;
  id?: string;
  visual: ReactNode;
};

function PhoneVisual() {
  return (
    <div className="cine-phone" aria-hidden="true">
      <div className="cine-phone-top">
        <b>Rank Assistant</b>
        <span>● LIVE</span>
      </div>
      <div className="chat">
        <div className="bub ai">
          <small>AI</small>
          Hey! Saw you scanned the code — curious about the product, or the income side?
        </div>
        <div className="bub me">Both, honestly. But I&apos;m skeptical.</div>
        <div className="bub ai">
          <small>AI</small>
          Totally fair. Day-to-day wellness, or building something on the side? I&apos;ll point you to
          what fits.
        </div>
        <div className="typing">
          <i />
          <i />
          <i />
        </div>
      </div>
    </div>
  );
}

function QrVisual() {
  return (
    <div className="cine-qr-big" aria-hidden="true">
      <QrCodeArt />
      <span className="cine-qr-beam" />
    </div>
  );
}

function GraphVisual() {
  return (
    <svg className="cine-graph" viewBox="0 0 320 260" aria-hidden="true">
      <g className="cine-graph-links" fill="none" strokeWidth="1.4">
        <path d="M160 50 L70 130" />
        <path d="M160 50 L250 130" />
        <path d="M70 130 L120 210" />
        <path d="M250 130 L200 210" />
        <path d="M70 130 L250 130" />
        <path d="M160 50 L160 210" opacity="0.4" />
      </g>
      <g className="cine-graph-nodes">
        <circle cx="160" cy="50" r="13" />
        <circle cx="70" cy="130" r="10" />
        <circle cx="250" cy="130" r="10" />
        <circle cx="120" cy="210" r="8" />
        <circle cx="200" cy="210" r="8" />
        <circle cx="160" cy="210" r="5" opacity="0.6" />
      </g>
    </svg>
  );
}

function OrbitVisual() {
  return (
    <div className="cine-orbit" aria-hidden="true">
      <span className="cine-orbit-core" />
      <span className="cine-orbit-ring r1">
        <i />
      </span>
      <span className="cine-orbit-ring r2">
        <i />
      </span>
      <span className="cine-orbit-ring r3">
        <i />
      </span>
    </div>
  );
}

function TreeVisual() {
  const nodes = [
    { name: "You", meta: "$84,200 vol", cls: "" },
    { name: "Sofia R.", meta: "42 signups", cls: "c1" },
    { name: "Marcus L.", meta: "$11,400", cls: "c2" },
    { name: "Aisha K.", meta: "$7,900", cls: "c2" },
    { name: "Diego M.", meta: "31 signups", cls: "c1" },
  ];
  return (
    <div className="cine-tree" aria-hidden="true">
      <div className="cine-tree-kpis">
        <div>
          <CountUp target={248} />
          <span>sign-ups</span>
        </div>
        <div>
          <CountUp target={84} prefix="$" suffix="k" />
          <span>volume MTD</span>
        </div>
        <div>
          <CountUp target={6} />
          <span>rank-ups</span>
        </div>
      </div>
      {nodes.map((node) => (
        <div className={`cine-tree-node ${node.cls}`.trim()} key={node.name}>
          <span className="dot" />
          <b>{node.name}</b>
          <em>{node.meta}</em>
        </div>
      ))}
    </div>
  );
}

type WorkTile = Chapter & { hueA: string; hueB: string };

const chapters: WorkTile[] = [
  {
    index: "01",
    kicker: "AI Chat Closer",
    title: "A closer that never sleeps",
    copy: "Trained on your products and your story, it qualifies, educates, and closes — in your voice, at any hour, with every objection handled.",
    visual: <PhoneVisual />,
    hueA: "rgba(28, 167, 236, 0.32)",
    hueB: "rgba(12, 60, 96, 0.5)",
  },
  {
    index: "02",
    kicker: "QR Funnels",
    title: "One code. A whole funnel.",
    copy: "Every rep, post, and event gets a unique QR code that opens a branded landing page and a live AI conversation in seconds.",
    visual: <QrVisual />,
    hueA: "rgba(124, 108, 246, 0.3)",
    hueB: "rgba(40, 28, 96, 0.5)",
  },
  {
    index: "03",
    kicker: "Knowledge Graph",
    title: "Grounded. Compliant. True.",
    copy: "Answers come from your company's real product, pricing, and compliance docs — RAG-powered, with no made-up claims. Ever.",
    visual: <GraphVisual />,
    hueA: "rgba(20, 140, 190, 0.3)",
    hueB: "rgba(8, 48, 72, 0.55)",
  },
  {
    index: "04",
    kicker: "Smart Follow-up",
    title: "No warm lead left behind",
    copy: "The maybes and the ghosts get well-timed, automatic re-engagement until they're ready — your pipeline warms itself.",
    visual: <OrbitVisual />,
    hueA: "rgba(167, 139, 250, 0.26)",
    hueB: "rgba(26, 20, 70, 0.55)",
  },
  {
    index: "05",
    kicker: "Team Tree Dashboard",
    title: "Watch the tree grow live",
    copy: "Sign-ups, volume, and the value of every sale — by leg, by person, in real time. Momentum you can actually see.",
    id: "dashboard",
    visual: <TreeVisual />,
    hueA: "rgba(28, 167, 236, 0.28)",
    hueB: "rgba(10, 70, 90, 0.5)",
  },
];

export function ChapterScenes() {
  return (
    <div id="features" className="cine-work">
      <div className="cine-work-head">
        <p className="cine-eyebrow">Selected capabilities</p>
        <span className="cine-work-count">05</span>
      </div>
      {chapters.map((tile) => (
        <a
          className="cine-work-tile"
          href="#cta"
          id={tile.id}
          data-scene
          data-cursor-label="View"
          key={tile.index}
          style={{ "--hue-a": tile.hueA, "--hue-b": tile.hueB } as React.CSSProperties}
        >
          <div className="cine-work-media" aria-hidden="true">
            <div className="cine-work-bg" />
            <div className="cine-work-visual">{tile.visual}</div>
          </div>
          <div className="cine-work-info">
            <span className="cine-work-index">{tile.index}</span>
            <span className="cine-work-cat">{tile.kicker}</span>
          </div>
          <h3 className="cine-work-title">{tile.title}</h3>
          <p className="cine-work-copy">{tile.copy}</p>
          <span className="cine-work-arrow" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M5 19 19 5M9 5h10v10" />
            </svg>
          </span>
        </a>
      ))}
    </div>
  );
}

/* ---------------------------------- stats -------------------------------- */

const marqueeItems = [
  "24/7 closing",
  "zero cold DMs",
  "compliant by design",
  "duplication that works",
  "follow-up on autopilot",
];

export function StatsScene() {
  const row = [...marqueeItems, ...marqueeItems];
  return (
    <section className="cine-stats" data-scene>
      <div className="cine-marquee" aria-hidden="true">
        <div className="cine-marquee-track">
          {row.map((item, index) => (
            <span key={`${item}-${index}`}>
              {item} <i>✦</i>
            </span>
          ))}
        </div>
      </div>
      <div className="cine-stats-grid">
        <div className="cine-stat">
          <CountUp target={92} suffix="%" />
          <span>of prospects are lost to slow or no follow-up</span>
        </div>
        <div className="cine-stat">
          <b>5 min</b>
          <span>response window where leads convert 8× more</span>
        </div>
        <div className="cine-stat">
          <b>∞</b>
          <span>conversations handled at once, in your voice</span>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- quotes -------------------------------- */

const quotes = [
  {
    text: "My follow-up used to be my weakness — now it's my edge. Signed 11 new reps last month.",
    name: "Tara M.",
    role: "Wellness brand · 2 yrs in",
  },
  {
    text: "Duplication finally feels real because everyone has the same closer in their pocket.",
    name: "James C.",
    role: "Team builder · Diamond",
  },
  {
    text: "Prospects feel heard, and the ones who aren't ready get nurtured automatically.",
    name: "Priya N.",
    role: "Nutrition · part-time",
  },
];

export function QuotesScene() {
  return (
    <section className="cine-quotes" id="stories" data-scene>
      <p className="cine-eyebrow">From the field</p>
      <h2 className="cine-section-title">Reps are ranking up faster</h2>
      <div className="cine-quotes-grid">
        {quotes.map((quote, index) => (
          <figure className="cine-quote" style={{ "--i": index } as React.CSSProperties} key={quote.name}>
            <span aria-hidden="true">&ldquo;</span>
            <blockquote>{quote.text}</blockquote>
            <figcaption>
              <b>{quote.name}</b> {quote.role}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/* --------------------------------- finale -------------------------------- */

export function FinaleScene() {
  return (
    <section className="cine-finale" id="cta" data-scene>
      <div className="cine-sticky">
        <h2 className="cine-display cine-finale-title">
          Ready to <em>rank up?</em>
        </h2>
        <p className="cine-lede">
          Spin up your QR funnel, train it on your products in minutes, and let it close while you
          build relationships.
        </p>
        <div className="cine-hero-cta">
          <a href="#" className="btn btn-primary" data-cursor>
            Start free
            <span className="btn-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M4 12h15M13 6l6 6-6 6" />
              </svg>
            </span>
          </a>
          <a href="#" className="btn btn-ghost" data-cursor>
            Book a demo
          </a>
        </div>
      </div>
    </section>
  );
}
