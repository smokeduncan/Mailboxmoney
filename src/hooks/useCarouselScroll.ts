"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useCarouselScroll() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);

  const update = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setCanScrollPrev(track.scrollLeft > 8);
    setCanScrollNext(track.scrollLeft < track.scrollWidth - track.clientWidth - 8);
  }, []);

  const scrollByStep = useCallback((direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    const step = Math.min(track.clientWidth * 0.8, 380);
    track.scrollBy({ left: direction * step, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    update();
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    let isDragging = false;
    let startX = 0;
    let startScrollLeft = 0;

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement;
      if (target.closest("a, button")) return;

      isDragging = true;
      startX = event.clientX;
      startScrollLeft = track.scrollLeft;
      track.classList.add("is-dragging");
      track.setPointerCapture(event.pointerId);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!isDragging) return;
      track.scrollLeft = startScrollLeft - (event.clientX - startX);
    };

    const endDrag = (event: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      track.classList.remove("is-dragging");
      if (track.hasPointerCapture(event.pointerId)) {
        track.releasePointerCapture(event.pointerId);
      }
      update();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (!track.contains(document.activeElement)) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        scrollByStep(-1);
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        scrollByStep(1);
      }
    };

    track.addEventListener("pointerdown", onPointerDown);
    track.addEventListener("pointermove", onPointerMove);
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);
    track.addEventListener("keydown", onKeyDown);

    return () => {
      track.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      track.removeEventListener("pointerdown", onPointerDown);
      track.removeEventListener("pointermove", onPointerMove);
      track.removeEventListener("pointerup", endDrag);
      track.removeEventListener("pointercancel", endDrag);
      track.removeEventListener("keydown", onKeyDown);
    };
  }, [scrollByStep, update]);

  return {
    trackRef,
    canScrollPrev,
    canScrollNext,
    scrollPrev: () => scrollByStep(-1),
    scrollNext: () => scrollByStep(1),
  };
}
