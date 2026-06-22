"use client";

import { useEffect } from "react";

/**
 * Pointer-reactive 3D tilt for chapter visuals.
 * The element leans toward the cursor while it moves over its scene,
 * easing back to rest when the pointer leaves. Damped per-frame for fluidity.
 */
export function useTilt() {
  useEffect(() => {
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const coarse = window.matchMedia?.("(pointer: coarse)")?.matches;
    if (reduceMotion || coarse) return;

    type Tilt = {
      el: HTMLElement;
      scene: HTMLElement;
      rx: number;
      ry: number;
      tx: number;
      ty: number;
    };

    const tilts: Tilt[] = Array.from(
      document.querySelectorAll<HTMLElement>(".cine-work-visual > *, .cine-chapter-visual > *"),
    ).flatMap((el) => {
      const scene = el.closest<HTMLElement>("[data-scene]");
      return scene ? [{ el, scene, rx: 0, ry: 0, tx: 0, ty: 0 }] : [];
    });
    if (tilts.length === 0) return;

    let raf = 0;
    let lastTime = performance.now();

    const onMove = (event: MouseEvent) => {
      for (const tilt of tilts) {
        const rect = tilt.scene.getBoundingClientRect();
        const inside =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom &&
          rect.top < window.innerHeight &&
          rect.bottom > 0;

        if (inside) {
          const nx = (event.clientX - rect.left) / rect.width - 0.5;
          const ny = (event.clientY - rect.top) / rect.height - 0.5;
          tilt.tx = ny * -10; // rotateX
          tilt.ty = nx * 12; // rotateY
        } else {
          tilt.tx = 0;
          tilt.ty = 0;
        }
      }
    };

    const loop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;
      const k = 1 - Math.exp(-12 * dt);

      for (const tilt of tilts) {
        tilt.rx += (tilt.tx - tilt.rx) * k;
        tilt.ry += (tilt.ty - tilt.ry) * k;
        if (Math.abs(tilt.rx) > 0.02 || Math.abs(tilt.ry) > 0.02) {
          tilt.el.style.transform = `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`;
        } else if (tilt.el.style.transform) {
          tilt.el.style.transform = "";
        }
      }

      raf = window.requestAnimationFrame(loop);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    raf = window.requestAnimationFrame(loop);

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.cancelAnimationFrame(raf);
      for (const tilt of tilts) tilt.el.style.transform = "";
    };
  }, []);
}
