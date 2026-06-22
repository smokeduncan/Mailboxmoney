import type { ReactNode } from "react";

export type PlatformCard = {
  href: string;
  title: ReactNode;
  description: string;
  background: ReactNode;
};

function PlusIcon() {
  return (
    <span className="plus">
      <svg viewBox="0 0 24 24">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </span>
  );
}

export function PlatformCardItem({ card }: { card: PlatformCard }) {
  return (
    <a className="mcard reveal" href={card.href}>
      <div className="mcard-bg">{card.background}</div>
      <div className="mcard-body">
        <h3>{card.title}</h3>
        <div className="mcard-detail">
          <p>{card.description}</p>
          <span className="learn">
            Learn more <i />
          </span>
        </div>
      </div>
      <PlusIcon />
    </a>
  );
}

export const platformCards: PlatformCard[] = [
  {
    href: "#features",
    title: (
      <>
        AI Chat
        <br />
        Closer
      </>
    ),
    description:
      "Go beyond cold DMs with a 24/7 AI agent that qualifies leads, answers objections, and closes — trained on your products and your story.",
    background: (
      <svg viewBox="0 0 560 412" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="b1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0C1E30" />
            <stop offset="1" stopColor="#0A1119" />
          </linearGradient>
          <radialGradient id="g1" cx="52%" cy="40%" r="58%">
            <stop offset="0" stopColor="#1CA7EC" stopOpacity=".45" />
            <stop offset="1" stopColor="#1CA7EC" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="560" height="412" fill="url(#b1)" />
        <ellipse cx="300" cy="150" rx="250" ry="190" fill="url(#g1)" />
        <rect x="168" y="116" width="210" height="130" rx="30" fill="none" stroke="#1CA7EC" strokeWidth="3" opacity=".4" />
        <rect x="206" y="150" width="210" height="130" rx="30" fill="rgba(10,22,36,.55)" stroke="#5CC4F5" strokeWidth="3" />
        <path d="M250 280 v34 l34 -34" fill="#5CC4F5" />
        <g fill="#5CC4F5">
          <circle cx="270" cy="215" r="9" />
          <circle cx="311" cy="215" r="9" />
          <circle cx="352" cy="215" r="9" />
        </g>
      </svg>
    ),
  },
  {
    href: "#features",
    title: (
      <>
        AI Calling
        <br />&amp; Rebuttals
      </>
    ),
    description:
      "Voice outreach and objection handling powered by your approved rebuttal library — every call gated by consent and owner approval.",
    background: (
      <svg viewBox="0 0 560 412" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="b6" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0B2236" />
            <stop offset="1" stopColor="#0A1018" />
          </linearGradient>
          <radialGradient id="g6" cx="50%" cy="48%" r="56%">
            <stop offset="0" stopColor="#1CA7EC" stopOpacity=".42" />
            <stop offset="1" stopColor="#1CA7EC" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="560" height="412" fill="url(#b6)" />
        <ellipse cx="290" cy="200" rx="240" ry="185" fill="url(#g6)" />
        <circle cx="290" cy="206" r="27" fill="#1CA7EC" />
        <path d="M281 193 L281 219 L305 206 Z" fill="#0A1119" />
        <g stroke="#5CC4F5" strokeWidth="2" opacity=".45" strokeDasharray="2 9">
          <line x1="290" y1="206" x2="160" y2="127" />
          <line x1="290" y1="206" x2="420" y2="127" />
          <line x1="290" y1="206" x2="180" y2="313" />
          <line x1="290" y1="206" x2="400" y2="313" />
        </g>
      </svg>
    ),
  },
  {
    href: "#features",
    title: (
      <>
        QR
        <br />
        Funnels
      </>
    ),
    description:
      "One scan opens a branded landing page and live AI chat. Generate a unique code for every rep, post, and event.",
    background: (
      <svg viewBox="0 0 560 412" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="b2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0B2236" />
            <stop offset="1" stopColor="#0A1018" />
          </linearGradient>
          <radialGradient id="g2" cx="50%" cy="26%" r="55%">
            <stop offset="0" stopColor="#5CC4F5" stopOpacity=".4" />
            <stop offset="1" stopColor="#5CC4F5" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="560" height="412" fill="url(#b2)" />
        <ellipse cx="290" cy="120" rx="240" ry="170" fill="url(#g2)" />
        <g fill="#1CA7EC" opacity=".9">
          <rect x="232" y="66" width="30" height="30" rx="6" />
          <rect x="298" y="66" width="30" height="30" rx="6" />
          <rect x="258" y="106" width="30" height="30" rx="6" />
        </g>
        <circle cx="291" cy="316" r="13" fill="#1CA7EC" />
      </svg>
    ),
  },
  {
    href: "#features",
    title: (
      <>
        Smart
        <br />
        Follow-up
      </>
    ),
    description:
      "Automatic, well-timed nudges re-engage the maybes and no-shows — so no warm lead ever slips through the cracks.",
    background: (
      <svg viewBox="0 0 560 412" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="b3" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0C2032" />
            <stop offset="1" stopColor="#0A1119" />
          </linearGradient>
          <radialGradient id="g3" cx="50%" cy="48%" r="52%">
            <stop offset="0" stopColor="#1CA7EC" stopOpacity=".4" />
            <stop offset="1" stopColor="#1CA7EC" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="560" height="412" fill="url(#b3)" />
        <ellipse cx="290" cy="200" rx="230" ry="190" fill="url(#g3)" />
        <circle cx="290" cy="200" r="62" fill="none" stroke="#5CC4F5" strokeWidth="3" opacity=".6" />
        <path d="M302 150 L268 206 L292 206 L282 258 L320 196 L296 196 Z" fill="#1CA7EC" />
      </svg>
    ),
  },
  {
    href: "#dashboard",
    title: (
      <>
        Team
        <br />
        Tree
      </>
    ),
    description:
      "Watch sign-ups, sales volume, and your full downline hierarchy update live — by leg and by person.",
    background: (
      <svg viewBox="0 0 560 412" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="b4" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0B2034" />
            <stop offset="1" stopColor="#0A1018" />
          </linearGradient>
          <radialGradient id="g4" cx="50%" cy="30%" r="58%">
            <stop offset="0" stopColor="#1CA7EC" stopOpacity=".4" />
            <stop offset="1" stopColor="#1CA7EC" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="560" height="412" fill="url(#b4)" />
        <ellipse cx="290" cy="130" rx="240" ry="180" fill="url(#g4)" />
        <circle cx="290" cy="96" r="16" fill="#1CA7EC" />
        <g fill="#5CC4F5">
          <circle cx="210" cy="216" r="13" />
          <circle cx="370" cy="216" r="13" />
        </g>
      </svg>
    ),
  },
  {
    href: "#features",
    title: (
      <>
        Plug-in
        <br />
        Integrations
      </>
    ),
    description:
      "Connect your back office, CRM, and sign-up flows so every conversion lands under the right sponsor automatically.",
    background: (
      <svg viewBox="0 0 560 412" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="b5" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0C1E30" />
            <stop offset="1" stopColor="#0A1119" />
          </linearGradient>
          <radialGradient id="g5" cx="50%" cy="42%" r="56%">
            <stop offset="0" stopColor="#5CC4F5" stopOpacity=".38" />
            <stop offset="1" stopColor="#5CC4F5" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="560" height="412" fill="url(#b5)" />
        <ellipse cx="290" cy="160" rx="240" ry="180" fill="url(#g5)" />
        <rect x="168" y="140" width="124" height="124" rx="28" fill="none" stroke="#5CC4F5" strokeWidth="3" />
        <rect x="268" y="160" width="124" height="124" rx="28" fill="rgba(10,22,36,.5)" stroke="#1CA7EC" strokeWidth="3" />
      </svg>
    ),
  },
];
