import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Hero } from "@/components/marketing/Hero";

describe("Hero motion polish", () => {
  it("renders QR scan affordance and orchestrated hero structure", () => {
    const { container } = render(<Hero />);

    expect(container.querySelector(".hero-headline")).toBeTruthy();
    expect(container.querySelector(".qr-scan-line")).toBeTruthy();
    expect(container.querySelector(".qr-pulse-ring")).toBeTruthy();
    expect(container.querySelector(".phone-inner")).toBeTruthy();
    expect(container.querySelector(".qr-float")).toBeTruthy();
  });
});
