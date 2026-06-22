"use client";

import { useEffect, useRef } from "react";

type Particle = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  r: number;
  hue: number;
};

export function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduceMotion) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let raf = 0;
    let mouseX = 0.5;
    let mouseY = 0.5;
    let scrollDrift = 0;
    let lastScrollY = window.scrollY;
    const particles: Particle[] = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const seed = () => {
      particles.length = 0;
      const count = Math.min(140, Math.floor((width * height) / 14000));
      for (let i = 0; i < count; i += 1) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          z: 0.25 + Math.random() * 0.75,
          vx: (Math.random() - 0.5) * 0.12,
          vy: (Math.random() - 0.5) * 0.12,
          r: 0.6 + Math.random() * 1.6,
          hue: Math.random() > 0.82 ? 258 : 199,
        });
      }
    };

    const onMouse = (event: MouseEvent) => {
      mouseX = event.clientX / width;
      mouseY = event.clientY / height;
    };

    const draw = () => {
      const scrollY = window.scrollY;
      scrollDrift += (scrollY - lastScrollY) * 0.012;
      scrollDrift *= 0.92;
      lastScrollY = scrollY;

      ctx.clearRect(0, 0, width, height);
      const px = (mouseX - 0.5) * 26;
      const py = (mouseY - 0.5) * 26;

      for (const p of particles) {
        p.x += p.vx * p.z;
        p.y += p.vy * p.z - scrollDrift * p.z;

        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;
        if (p.y < -10) p.y = height + 10;
        if (p.y > height + 10) p.y = -10;

        const alpha = 0.12 + p.z * 0.3;
        ctx.beginPath();
        ctx.arc(p.x + px * p.z, p.y + py * p.z, p.r * p.z, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 86%, 70%, ${alpha})`;
        ctx.fill();
      }

      raf = window.requestAnimationFrame(draw);
    };

    resize();
    seed();
    draw();
    window.addEventListener("resize", resize);
    window.addEventListener("resize", seed);
    window.addEventListener("mousemove", onMouse, { passive: true });

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("resize", seed);
      window.removeEventListener("mousemove", onMouse);
    };
  }, []);

  return <canvas ref={canvasRef} className="cine-particles" aria-hidden="true" />;
}
