"use client";

import { useEffect, useRef } from "react";

/**
 * Fluid cursor:
 *  - dot tracks the pointer 1:1 (zero perceived latency)
 *  - ring follows with tight damping and squash-and-stretch from velocity
 *  - a soft light "torch" trails the pointer through the scene
 *  - elements marked [data-magnetic] are pulled toward the cursor
 */
export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const torchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const ring = ringRef.current;
    const torch = torchRef.current;
    if (!dot || !ring || !torch) return;

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const coarse = window.matchMedia?.("(pointer: coarse)")?.matches;
    if (reduceMotion || coarse) return;

    document.documentElement.classList.add("cine-has-cursor");

    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let rx = x;
    let ry = y;
    let tx = x;
    let ty = y;
    let hover = false;
    let down = false;
    let raf = 0;
    let lastTime = performance.now();

    /* magnetic elements */
    type Magnet = { el: HTMLElement; mx: number; my: number };
    const magnets: Magnet[] = Array.from(
      document.querySelectorAll<HTMLElement>(".cine .btn, .cine [data-magnetic]"),
    ).map((el) => ({ el, mx: 0, my: 0 }));

    let label = "";

    const onMove = (event: MouseEvent) => {
      x = event.clientX;
      y = event.clientY;
      // dot is glued to the pointer — no smoothing, no latency
      dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const target = event.target as HTMLElement | null;
      const labelled = target?.closest<HTMLElement>("[data-cursor-label]");
      const nextLabel = labelled?.dataset.cursorLabel ?? "";
      if (nextLabel !== label) {
        label = nextLabel;
        ring.textContent = label;
        ring.classList.toggle("is-label", Boolean(label));
      }
      hover = Boolean(label || target?.closest("a, button, [data-cursor], [data-magnetic]"));
    };

    const onDown = () => {
      down = true;
    };

    const onUp = () => {
      down = false;
    };

    const loop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;

      // frame-rate independent damping (≈ critically tight follow)
      const k = 1 - Math.exp(-22 * dt);
      const prevRx = rx;
      const prevRy = ry;
      rx += (x - rx) * k;
      ry += (y - ry) * k;

      const tk = 1 - Math.exp(-8 * dt);
      tx += (x - tx) * tk;
      ty += (y - ty) * tk;

      // velocity → squash & stretch
      const vx = (rx - prevRx) / Math.max(dt, 0.001);
      const vy = (ry - prevRy) / Math.max(dt, 0.001);
      const speed = Math.hypot(vx, vy);
      const stretch = label ? Math.min(speed / 6000, 0.12) : Math.min(speed / 3000, 0.42);
      const angle = label ? 0 : Math.atan2(vy, vx);
      const base = label ? 2.4 : hover ? 1.8 : 1;
      const press = down ? 0.82 : 1;
      const sx = (1 + stretch) * base * press;
      const sy = (1 - stretch * 0.72) * base * press;

      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) rotate(${angle}rad) scale(${sx}, ${sy})`;
      ring.classList.toggle("is-hover", hover);
      torch.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;

      // magnetic pull
      for (const magnet of magnets) {
        const rect = magnet.el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);
        const radius = Math.max(rect.width, rect.height) * 1.15;
        const targetX = dist < radius ? dx * 0.28 : 0;
        const targetY = dist < radius ? dy * 0.28 : 0;
        magnet.mx += (targetX - magnet.mx) * k;
        magnet.my += (targetY - magnet.my) * k;
        if (Math.abs(magnet.mx) > 0.05 || Math.abs(magnet.my) > 0.05) {
          magnet.el.style.translate = `${magnet.mx.toFixed(2)}px ${magnet.my.toFixed(2)}px`;
        } else if (magnet.el.style.translate) {
          magnet.el.style.translate = "";
        }
      }

      raf = window.requestAnimationFrame(loop);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mousedown", onDown, { passive: true });
    window.addEventListener("mouseup", onUp, { passive: true });
    raf = window.requestAnimationFrame(loop);

    return () => {
      document.documentElement.classList.remove("cine-has-cursor");
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      window.cancelAnimationFrame(raf);
      for (const magnet of magnets) magnet.el.style.translate = "";
    };
  }, []);

  return (
    <>
      <div ref={torchRef} className="cine-torch" aria-hidden="true" />
      <div className="cine-cursor" aria-hidden="true">
        <div ref={ringRef} className="cine-cursor-ring" />
        <div ref={dotRef} className="cine-cursor-dot" />
      </div>
    </>
  );
}
