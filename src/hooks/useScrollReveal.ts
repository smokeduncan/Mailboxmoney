"use client";

import { useEffect, useRef } from "react";

export function useScrollReveal<T extends HTMLElement>(threshold = 0.14) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold },
    );

    const targets = el.querySelectorAll(".reveal");
    targets.forEach((target, index) => {
      const parent = target.closest(".steps, .feat-grid, .quotes, .menu-track");
      if (parent) {
        (target as HTMLElement).style.setProperty("--motion-item-index", String(index));
      }
      if (reduceMotion) {
        target.classList.add("in");
        return;
      }
      observer.observe(target);
    });

    if (el.classList.contains("reveal")) {
      if (reduceMotion) {
        el.classList.add("in");
      } else {
        observer.observe(el);
      }
    }

    return () => observer.disconnect();
  }, [threshold]);

  return ref;
}
