"use client";

import { useEffect, useRef, useState } from "react";

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
}

export function useHeroEntrance() {
  const ref = useRef<HTMLElement>(null);
  const [entered, setEntered] = useState(false);
  const [phoneFloatReady, setPhoneFloatReady] = useState(false);
  const [qrFloatReady, setQrFloatReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (prefersReducedMotion()) {
      const frame = requestAnimationFrame(() => {
        setEntered(true);
        setPhoneFloatReady(false);
        setQrFloatReady(false);
      });
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setEntered(true);
        observer.disconnect();
      },
      { threshold: 0.2 },
    );

    observer.observe(el);

    const phoneTimer = window.setTimeout(() => setPhoneFloatReady(true), 1600);
    const qrTimer = window.setTimeout(() => setQrFloatReady(true), 1900);

    return () => {
      observer.disconnect();
      window.clearTimeout(phoneTimer);
      window.clearTimeout(qrTimer);
    };
  }, []);

  const heroClassName = [
    entered ? "is-entered" : "",
    phoneFloatReady ? "phone-float-ready" : "",
    qrFloatReady ? "qr-float-ready" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return { ref, entered, heroClassName };
}
