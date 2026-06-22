"use client";

import { useScrollReveal } from "@/hooks/useScrollReveal";
import { CountUp } from "./CountUp";

const checklistIcon = (
  <svg viewBox="0 0 24 24">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const checklist = [
  "Live tree view of your full team hierarchy",
  "Sign-ups, sales volume & value per rep",
  "Auto-attribution to the right sponsor",
  "Rank progress & momentum alerts",
];

const treeNodes = [
  { name: "You", meta: "$84,200 vol", className: "", dot: "var(--green-bright)" },
  { name: "Sofia R.", meta: "42 signups", className: "child", dot: "var(--green)" },
  { name: "Marcus L.", meta: "$11,400", className: "child2", dot: "var(--teal-500)" },
  { name: "Aisha K.", meta: "$7,900", className: "child2", dot: "var(--teal-500)" },
  { name: "Diego M.", meta: "31 signups", className: "child", dot: "var(--green)" },
];

export function DashboardPreview() {
  const ref = useScrollReveal<HTMLElement>();

  return (
    <section className="dash marketing-section" id="dashboard" ref={ref}>
      <div className="wrap dash-grid">
        <div className="reveal">
          <span className="eyebrow">Master Dashboard</span>
          <h2>See your whole organization in one tree.</h2>
          <p>
            Track every scan, sign-up, and sale as it happens. Drill into any leg of your downline and
            watch volume and rank advancement build in real time.
          </p>
          <ul>
            {checklist.map((item) => (
              <li key={item}>
                {checklistIcon}
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="dash-vis reveal">
          <div className="head">
            <b>Team Performance</b>
            <span>● Live</span>
          </div>
          <div className="kpis">
            <div className="kpi">
              <CountUp target={248} />
              <span>New sign-ups</span>
            </div>
            <div className="kpi">
              <CountUp target={84} prefix="$" suffix="k" />
              <span>Volume MTD</span>
            </div>
            <div className="kpi">
              <CountUp target={6} />
              <span>Rank-ups</span>
            </div>
          </div>
          <div className="tree">
            {treeNodes.map((node) => (
              <div key={node.name} className={`node ${node.className}`.trim()}>
                <span className="dot" style={{ background: node.dot }} />
                <b>{node.name}</b>
                <em>{node.meta}</em>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
