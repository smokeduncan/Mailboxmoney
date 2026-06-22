"use client";

import { useScrollReveal } from "@/hooks/useScrollReveal";

const features = [
  {
    title: "AI Chat Closer",
    text: "A conversational agent that qualifies, educates, and closes — trained on your products and your personal story.",
    icon: (
      <svg viewBox="0 0 24 24">
        <rect x="3" y="11" width="18" height="10" rx="2.5" />
        <circle cx="12" cy="6" r="2" />
        <path d="M12 8v3" />
        <path d="M8.5 16h.01M15.5 16h.01" />
        <path d="M3 14H1.5M22.5 14H21" />
      </svg>
    ),
  },
  {
    title: "QR Funnels",
    text: "Generate unique QR codes for every rep, post, or event — each one opens a branded landing page and live AI chat.",
    icon: (
      <svg viewBox="0 0 24 24">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <path d="M14 14h3v3M21 14v3M14 21h3M21 21v.01" />
      </svg>
    ),
  },
  {
    title: "Knowledge Graph",
    text: "RAG-powered answers grounded in your company's real product, pricing, and compliance docs — no made-up claims.",
    icon: (
      <svg viewBox="0 0 24 24">
        <circle cx="18" cy="5" r="2.6" />
        <circle cx="6" cy="12" r="2.6" />
        <circle cx="18" cy="19" r="2.6" />
        <path d="M8.4 10.8 15.6 6.4M8.4 13.2 15.6 17.6" />
      </svg>
    ),
  },
  {
    title: "Smart Follow-up",
    text: "Automatic, well-timed re-engagement for the maybes and ghosts — so no warm lead ever slips away.",
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M13 2 4.5 13H11l-1 9 8.5-11H12l1-9z" />
      </svg>
    ),
  },
  {
    title: "Team Tree Dashboard",
    text: "A live hierarchy view of your downline — see sign-ups, volume, and value of every sale, by leg and by person.",
    icon: (
      <svg viewBox="0 0 24 24">
        <rect x="9" y="3" width="6" height="5" rx="1.5" />
        <rect x="3" y="16" width="6" height="5" rx="1.5" />
        <rect x="15" y="16" width="6" height="5" rx="1.5" />
        <path d="M12 8v5" />
        <path d="M6 16v-3h12v3" />
      </svg>
    ),
  },
  {
    title: "Plug-in Integrations",
    text: "Connect your back office, CRM, and sign-up flows so every conversion lands under the right sponsor automatically.",
    icon: (
      <svg viewBox="0 0 24 24">
        <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
        <path d="M10.5 9.5H4a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h6.5a1 1 0 0 0 1-1v-9.5a1 1 0 0 0-1-1z" />
        <path d="M21 14.5h-4.5a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1H20a1 1 0 0 0 1-1z" />
      </svg>
    ),
  },
];

export function Features() {
  const ref = useScrollReveal<HTMLElement>();

  return (
    <section className="marketing-section" id="features" ref={ref}>
      <div className="wrap">
        <div className="center reveal">
          <span className="eyebrow">The toolkit</span>
          <h2>Everything you need to rank up</h2>
          <p>
            Built around the way network marketing actually works — duplication, follow-up, and team
            momentum.
          </p>
        </div>
        <div className="feat-grid">
          {features.map((feature) => (
            <div key={feature.title} className="card reveal">
              <div className="ic">{feature.icon}</div>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
