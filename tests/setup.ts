import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

if (typeof window === "undefined") {
  // Node/integration tests skip browser mocks.
} else {
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});

class MockIntersectionObserver implements IntersectionObserver {
  readonly root: Element | Document | null = null;
  readonly rootMargin = "";
  readonly thresholds: readonly number[] = [];

  constructor(private callback: IntersectionObserverCallback) {}

  observe(target: Element) {
    this.callback([{ isIntersecting: true, target } as IntersectionObserverEntry], this);
  }

  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

Object.defineProperty(window, "IntersectionObserver", {
  writable: true,
  value: MockIntersectionObserver,
});

Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
  writable: true,
  value: () =>
    ({
      arc: () => {},
      beginPath: () => {},
      clearRect: () => {},
      fill: () => {},
      fillStyle: "",
      setTransform: () => {},
    }) as unknown as CanvasRenderingContext2D,
});

Object.defineProperty(window, "requestAnimationFrame", {
  writable: true,
  value: () => 0,
});

Object.defineProperty(window, "cancelAnimationFrame", {
  writable: true,
  value: () => {},
});

Element.prototype.scrollIntoView = function scrollIntoView() {};
}
