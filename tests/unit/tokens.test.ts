import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const tokensPath = resolve(process.cwd(), "src/styles/tokens.css");
const motionPath = resolve(process.cwd(), "src/styles/motion.css");

describe("design tokens", () => {
  it("defines core Rankhackers palette variables", () => {
    const css = readFileSync(tokensPath, "utf8");

    expect(css).toContain("--ink: #eaf1f8");
    expect(css).toContain("--teal-500: #1ca7ec");
    expect(css).toContain("--green-bright: #5cc4f5");
    expect(css).toContain("--cream: #0c1118");
  });

  it("defines shared motion tokens", () => {
    const css = readFileSync(tokensPath, "utf8");

    expect(css).toContain("--motion-duration-normal:");
    expect(css).toContain("--motion-ease-out:");
    expect(css).toContain("--motion-reveal-y:");
    expect(css).toContain("--motion-reveal-y-mobile:");
    expect(css).toContain("--motion-stagger:");
    expect(css).toContain("--motion-hero-phone:");
  });
});

describe("motion polish styles", () => {
  it("includes QR scan and carousel focus affordances", () => {
    const css = readFileSync(motionPath, "utf8");

    expect(css).toContain(".qr-scan-line");
    expect(css).toContain(".mcard:focus-visible");
    expect(css).toContain(".hero.is-entered .chat .bub:nth-child(1)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });
});
