"use client";

import { useEffect } from "react";

/**
 * Drives scroll-linked animation for every element marked [data-scene].
 *
 * Each scene receives:
 *  - a `--p` custom property from 0 → 1 as it travels through the viewport
 *  - an `is-active` class while any part of it is on screen
 *
 * Runs as a continuous rAF loop so progress stays perfectly in sync with
 * the inertial smooth scroller (which moves the page every frame).
 */
export function useSceneProgress() {
  useEffect(() => {
    const scenes = Array.from(document.querySelectorAll<HTMLElement>("[data-scene]"));
    if (scenes.length === 0) return;

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduceMotion) {
      for (const scene of scenes) {
        scene.style.setProperty("--p", "1");
        scene.classList.add("is-active");
      }
      return;
    }

    let raf = 0;
    let lastScrollY = -1;
    let lastVh = -1;

    const update = () => {
      const scrollY = window.scrollY;
      const vh = window.innerHeight;

      // skip work when nothing moved
      if (scrollY !== lastScrollY || vh !== lastVh) {
        lastScrollY = scrollY;
        lastVh = vh;

        for (const scene of scenes) {
          const rect = scene.getBoundingClientRect();
          const onScreen = rect.bottom > -80 && rect.top < vh + 80;
          scene.classList.toggle("is-active", onScreen);
          if (!onScreen) continue;

          let progress: number;
          if (rect.height > vh * 1.2) {
            // pinned scene: progress over the extra scroll length
            progress = -rect.top / (rect.height - vh);
          } else {
            // flowing scene: progress as it crosses the viewport
            progress = (vh - rect.top) / (vh + rect.height);
          }
          scene.style.setProperty("--p", String(Math.min(1, Math.max(0, progress)).toFixed(4)));
        }
      }

      raf = window.requestAnimationFrame(update);
    };

    raf = window.requestAnimationFrame(update);

    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, []);
}
