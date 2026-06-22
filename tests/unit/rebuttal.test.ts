import { describe, expect, it } from "vitest";
import {
  DEFAULT_REBUTTALS,
  pickBestRebuttalMatch,
  scoreRebuttalTags,
  type RebuttalView,
} from "@/lib/rebuttal";

function rebuttalFromSeed(index: number): RebuttalView {
  const item = DEFAULT_REBUTTALS[index];
  if (!item) throw new Error(`Missing seed rebuttal at index ${index}`);

  return {
    id: `seed-${index}`,
    title: item.title,
    tags: item.tags,
    script: item.script,
    complianceNote: item.complianceNote ?? null,
    usageCount: 0,
  };
}

describe("scoreRebuttalTags", () => {
  it("scores multi-word price tags", () => {
    const result = scoreRebuttalTags("This sounds too expensive for me", ["too expensive", "price"]);
    expect(result.matchedTag).toBe("too expensive");
    expect(result.score).toBeGreaterThan(0);
  });

  it("matches scam and pyramid skepticism", () => {
    expect(scoreRebuttalTags("Is this a scam?", ["scam"]).matchedTag).toBe("scam");
    expect(scoreRebuttalTags("Sounds like a pyramid scheme", ["pyramid"]).matchedTag).toBe("pyramid");
  });
});

describe("pickBestRebuttalMatch", () => {
  const rebuttals = DEFAULT_REBUTTALS.map((item, index) => rebuttalFromSeed(index));

  it("matches price objections to the price rebuttal", () => {
    const match = pickBestRebuttalMatch("The pricing feels too expensive", rebuttals);
    expect(match?.title).toContain("too expensive");
    expect(match?.script).toMatch(/price matters/i);
  });

  it("matches scam skepticism to the compliance-safe rebuttal", () => {
    const match = pickBestRebuttalMatch("This feels like a pyramid scam", rebuttals);
    expect(match?.title).toContain("scam or pyramid");
    expect(match?.script).toMatch(/results vary/i);
  });

  it("returns null when no tags match", () => {
    expect(pickBestRebuttalMatch("What are the ingredients?", rebuttals)).toBeNull();
  });
});
