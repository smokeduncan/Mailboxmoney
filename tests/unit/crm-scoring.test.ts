import { describe, expect, it } from "vitest";
import { inferPipelineStage } from "@/lib/crm/next-action";
import { calculateLeadScore, scoreBandForValue } from "@/lib/crm/scoring";

describe("lead scoring and stages", () => {
  it("scores hot leads with product interest and contact info", () => {
    const score = calculateLeadScore({
      messageCount: 4,
      intentClass: "product_buyer",
      interestSignals: ["product_curiosity", "urgency"],
      objections: [],
      riskFlags: [],
      hasEmail: true,
      hasPhone: true,
      pipelineStage: "hot",
      doNotContact: false,
    });

    expect(score.score).toBeGreaterThanOrEqual(70);
    expect(score.band).toBe("hot");
  });

  it("returns cold score for do-not-contact", () => {
    const score = calculateLeadScore({
      messageCount: 5,
      intentClass: "product_buyer",
      interestSignals: [],
      objections: [],
      riskFlags: ["do_not_contact"],
      hasEmail: true,
      hasPhone: true,
      pipelineStage: "do_not_contact",
      doNotContact: true,
    });

    expect(score.score).toBe(0);
    expect(score.band).toBe("cold");
  });

  it("advances stage on confirmed conversions only", () => {
    expect(
      inferPipelineStage({
        currentStage: "engaged",
        messageCount: 2,
        score: 50,
        doNotContact: false,
        hasBookCallConversion: false,
        hasPurchaseConversion: true,
        hasSignupConversion: false,
        repLockedStage: false,
      }),
    ).toBe("purchased");

    expect(
      inferPipelineStage({
        currentStage: "engaged",
        messageCount: 2,
        score: 50,
        doNotContact: false,
        hasBookCallConversion: false,
        hasPurchaseConversion: false,
        hasSignupConversion: true,
        repLockedStage: false,
      }),
    ).toBe("joined");
  });

  it("maps score bands", () => {
    expect(scoreBandForValue(75)).toBe("hot");
    expect(scoreBandForValue(45)).toBe("warm");
    expect(scoreBandForValue(10)).toBe("cold");
  });
});
