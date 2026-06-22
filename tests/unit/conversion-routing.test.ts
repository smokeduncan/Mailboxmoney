import { describe, expect, it } from "vitest";
import {
  intentToAutoConversion,
  intentToSuggestedConversion,
  isSupportedConversionType,
  sessionStatusForConversion,
} from "@/lib/conversion-routing";

describe("conversion routing", () => {
  it("routes product intent to purchase", () => {
    expect(intentToSuggestedConversion("product")).toBe("purchase");
  });

  it("routes business intent to signup", () => {
    expect(intentToSuggestedConversion("business")).toBe("signup");
  });

  it("routes nurture intent to lead CTA and nurture auto-conversion", () => {
    expect(intentToSuggestedConversion("nurture")).toBe("lead");
    expect(intentToAutoConversion("nurture")).toBe("nurture");
  });

  it("accepts supported conversion types only", () => {
    expect(isSupportedConversionType("purchase")).toBe(true);
    expect(isSupportedConversionType("signup")).toBe(true);
    expect(isSupportedConversionType("lead")).toBe(true);
    expect(isSupportedConversionType("book_call")).toBe(true);
    expect(isSupportedConversionType("nurture")).toBe(true);
    expect(isSupportedConversionType("invalid")).toBe(false);
  });

  it("maps conversion types to session status", () => {
    expect(sessionStatusForConversion("purchase")).toBe("converted");
    expect(sessionStatusForConversion("signup")).toBe("converted");
    expect(sessionStatusForConversion("book_call")).toBe("converted");
    expect(sessionStatusForConversion("lead")).toBe("nurture");
    expect(sessionStatusForConversion("nurture")).toBe("nurture");
  });
});
