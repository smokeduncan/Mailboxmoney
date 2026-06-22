"use client";

import { useEffect, useState } from "react";

const DURATION = 1100;

export function IntroLoader({ onDone }: { onDone: () => void }) {
  const [count, setCount] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduceMotion) {
      const timer = window.setTimeout(() => {
        setGone(true);
        onDone();
      }, 0);
      return () => window.clearTimeout(timer);
    }

    let raf = 0;
    const start = performance.now();

    const tick = (time: number) => {
      const progress = Math.min((time - start) / DURATION, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(eased * 100));
      if (progress < 1) {
        raf = window.requestAnimationFrame(tick);
      } else {
        setLeaving(true);
        onDone();
        window.setTimeout(() => setGone(true), 800);
      }
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (gone) return null;

  return (
    <div className={`cine-loader${leaving ? " is-leaving" : ""}`} aria-hidden="true">
      <div className="cine-loader-inner">
        <span className="chev cine-loader-chev">
          <span />
          <span />
          <span />
        </span>
        <span className="cine-loader-count">{count}</span>
        <span className="cine-loader-bar">
          <i style={{ transform: `scaleX(${count / 100})` }} />
        </span>
      </div>
    </div>
  );
}
