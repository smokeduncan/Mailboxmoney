"use client";

import { useEffect } from "react";

/**
 * Inertial smooth scrolling.
 *
 * Wheel input is intercepted and fed into a damped target; the real
 * window scroll position glides toward it every frame. Because the
 * actual scroll position changes, position: sticky, scroll anchors,
 * and the scene-progress engine all keep working untouched.
 *
 * Guards: disabled for touch devices and prefers-reduced-motion.
 * Keyboard, scrollbar drags, and programmatic scrolls stay native —
 * the engine re-syncs whenever an external scroll is detected.
 */
export function useSmoothScroll() {
  useEffect(() => {
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const coarse = window.matchMedia?.("(pointer: coarse)")?.matches;
    if (reduceMotion || coarse) return;

    const root = document.documentElement;
    root.classList.add("cine-smooth");

    let target = window.scrollY;
    let current = window.scrollY;
    let animating = false;
    let raf = 0;
    let lastTime = performance.now();

    const maxScroll = () => root.scrollHeight - window.innerHeight;

    const clamp = (value: number) => Math.max(0, Math.min(maxScroll(), value));

    const startLoop = () => {
      if (!animating) {
        animating = true;
        lastTime = performance.now();
        raf = window.requestAnimationFrame(loop);
      }
    };

    const loop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;

      const k = 1 - Math.exp(-10 * dt);
      current += (target - current) * k;

      if (Math.abs(target - current) < 0.4) {
        current = target;
        animating = false;
        window.scrollTo(0, current);
        return;
      }

      window.scrollTo(0, current);
      raf = window.requestAnimationFrame(loop);
    };

    const normalizeDelta = (event: WheelEvent) => {
      // lines → pixels; pages → viewport
      if (event.deltaMode === 1) return event.deltaY * 28;
      if (event.deltaMode === 2) return event.deltaY * window.innerHeight;
      return event.deltaY;
    };

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return; // pinch-zoom
      const scrollable = (event.target as HTMLElement | null)?.closest(
        "[data-native-scroll], .menu-track, textarea, select",
      );
      if (scrollable) return; // let inner carousels/inputs scroll natively

      event.preventDefault();
      target = clamp(target + normalizeDelta(event) * 1.05);
      startLoop();
    };

    const onExternalScroll = () => {
      // scrollbar drag / keyboard / hash jump — resync instead of fighting it
      if (!animating) {
        target = window.scrollY;
        current = window.scrollY;
      }
    };

    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link) return;
      const id = link.getAttribute("href")?.slice(1);
      if (!id) return;
      const dest = document.getElementById(id);
      if (!dest) return;
      event.preventDefault();
      target = clamp(dest.getBoundingClientRect().top + window.scrollY);
      startLoop();
      history.replaceState(null, "", `#${id}`);
    };

    const onResize = () => {
      target = clamp(target);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onExternalScroll, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("click", onClick);

    return () => {
      root.classList.remove("cine-smooth");
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onExternalScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("click", onClick);
      window.cancelAnimationFrame(raf);
    };
  }, []);
}
