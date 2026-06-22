"use client";

import { useScrollReveal } from "@/hooks/useScrollReveal";

const quotes = [
  {
    text: '"I went from manually DMing 30 people a day to letting the AI handle every scan. My follow-up used to be my weakness — now it\'s my edge. Signed 11 new reps last month."',
    initials: "TM",
    name: "Tara M.",
    role: "Wellness brand · 2 yrs in",
  },
  {
    text: '"My whole downline runs the same QR funnel now. Duplication finally feels real because everyone has the same closer in their pocket. The tree dashboard is addictive."',
    initials: "JC",
    name: "James C.",
    role: "Team builder · Diamond",
  },
  {
    text: '"The AI answers the exact objections I used to fumble. Prospects feel heard, and the ones who aren\'t ready get nurtured automatically. I just show up for the warm ones."',
    initials: "PN",
    name: "Priya N.",
    role: "Nutrition · part-time",
  },
];

export function Testimonials() {
  const ref = useScrollReveal<HTMLElement>();

  return (
    <section className="tnotes marketing-section" id="stories" ref={ref}>
      <div className="wrap">
        <div className="center reveal">
          <span className="eyebrow">From the field</span>
          <h2>Reps are ranking up faster</h2>
          <p>What happens when follow-up never falls through the cracks.</p>
        </div>
        <div className="quotes">
          {quotes.map((quote) => (
            <div key={quote.name} className="quote reveal">
              <div className="stars">★★★★★</div>
              <p>{quote.text}</p>
              <div className="who">
                <div className="av">{quote.initials}</div>
                <div>
                  <b>{quote.name}</b>
                  <span>{quote.role}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
