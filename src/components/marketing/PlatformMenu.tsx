"use client";

import { useCarouselScroll } from "@/hooks/useCarouselScroll";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { PlatformCardItem, platformCards } from "./platformCards";

export function PlatformMenu() {
  const { trackRef, canScrollPrev, canScrollNext, scrollPrev, scrollNext } = useCarouselScroll();
  const sectionRef = useScrollReveal<HTMLElement>();

  return (
    <section className="menu" id="explore" ref={sectionRef}>
      <div className="wrap menu-head">
        <div>
          <span className="eyebrow">The platform</span>
          <h2>One system. Every play.</h2>
        </div>
        <div className="menu-nav">
          <button type="button" className="mbtn" aria-label="Scroll left" disabled={!canScrollPrev} onClick={scrollPrev}>
            <svg viewBox="0 0 24 24">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button type="button" className="mbtn" aria-label="Scroll right" disabled={!canScrollNext} onClick={scrollNext}>
            <svg viewBox="0 0 24 24">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      <div className="menu-shell">
        <div
          className="menu-track"
          ref={trackRef}
          role="region"
          aria-roledescription="carousel"
          aria-label="Platform capabilities"
          tabIndex={0}
        >
          {platformCards.map((card, index) => (
            <PlatformCardItem key={index} card={card} />
          ))}
        </div>
      </div>
    </section>
  );
}
