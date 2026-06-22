"use client";

import { useScrollReveal } from "@/hooks/useScrollReveal";

const steps = [
  {
    num: "1",
    title: "The Hook",
    text: "A prospect scans your QR code on a landing page, card, or post and lands in a friendly AI chat.",
  },
  {
    num: "2",
    title: "The AI",
    text: "Powered by your knowledge base, it answers questions, handles objections, and reads intent.",
  },
  {
    num: "3",
    title: "The Route",
    text: "It sends each lead to the right outcome — buy the product, or sign up on the business side under you.",
  },
  {
    num: "4",
    title: "The Follow-up",
    text: "Fence-sitters and no-shows get retargeted with smart, timed nudges until they're ready.",
  },
  {
    num: "5",
    title: "The Dashboard",
    text: "Watch sign-ups, sales volume, and your whole downline tree update in real time.",
  },
];

export function HowItWorks() {
  const ref = useScrollReveal<HTMLElement>();

  return (
    <section className="how marketing-section" id="how" ref={ref}>
      <div className="wrap">
        <div className="center reveal">
          <span className="eyebrow">How it works</span>
          <h2>One scan. A full funnel.</h2>
          <p>
            From the moment a prospect scans your code, the AI runs the playbook your top earners wish
            they had time for.
          </p>
        </div>
        <div className="steps">
          {steps.map((step) => (
            <div key={step.num} className="step reveal">
              <div className="num">{step.num}</div>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
