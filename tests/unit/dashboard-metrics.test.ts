import { describe, expect, it } from "vitest";
import { countRankUps, isSunday, rollupConversions, startOfRollingPeriod } from "@/lib/dashboard/metrics";
import type { Conversion } from "@prisma/client";

function conversion(partial: Partial<Conversion>): Conversion {
  return {
    id: "conv-1",
    sessionId: null,
    type: "signup",
    amount: null,
    volume: null,
    sponsorId: "user-1",
    createdAt: new Date(),
    ...partial,
  };
}

describe("rollupConversions", () => {
  it("aggregates signups, purchases, and volume", () => {
    const rollup = rollupConversions([
      conversion({ type: "signup" }),
      conversion({ type: "signup" }),
      conversion({ type: "purchase", amount: 120, volume: 120 }),
      conversion({ type: "lead" }),
      conversion({ type: "nurture" }),
    ]);

    expect(rollup.signups).toBe(2);
    expect(rollup.purchases).toBe(1);
    expect(rollup.saleValue).toBe(120);
    expect(rollup.volume).toBe(120);
    expect(rollup.leads).toBe(1);
    expect(rollup.nurture).toBe(1);
  });
});

describe("countRankUps", () => {
  it("counts nodes meeting signup threshold", () => {
    expect(
      countRankUps([
        { signups: 12 },
        { signups: 4 },
        { signups: 10 },
      ]),
    ).toBe(2);
  });
});

describe("startOfRollingPeriod", () => {
  it("counts 35 non-Sunday days backward from the end date", () => {
    // 2026-06-08 is a Monday
    const end = new Date(2026, 5, 8, 12, 0, 0);
    const start = startOfRollingPeriod(end, 35);

    let counted = 0;
    const cursor = new Date(end);
    cursor.setHours(0, 0, 0, 0);

    while (cursor >= start) {
      if (!isSunday(cursor)) counted += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    expect(counted).toBe(35);
    expect(isSunday(start)).toBe(false);
  });

  it("skips Sundays when walking back from a Sunday end date", () => {
    // 2026-06-07 is a Sunday
    const end = new Date(2026, 5, 7, 12, 0, 0);
    const start = startOfRollingPeriod(end, 5);

    expect(isSunday(start)).toBe(false);
    expect(start.getTime()).toBeLessThan(new Date(2026, 5, 7, 0, 0, 0).getTime());
  });
});
