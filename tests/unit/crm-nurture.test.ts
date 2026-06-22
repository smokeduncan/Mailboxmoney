import { describe, expect, it } from "vitest";
import {
  buildNurtureScheduleTimes,
  NURTURE_SEQUENCE_DELAYS_MS,
  NURTURE_SEQUENCE_KEY,
} from "@/lib/crm/nurture";

describe("nurture scheduler", () => {
  it("defines four nurture delays ending at 7 days", () => {
    expect(NURTURE_SEQUENCE_DELAYS_MS).toHaveLength(4);
    expect(NURTURE_SEQUENCE_DELAYS_MS[0]).toBe(60 * 60 * 1000);
    expect(NURTURE_SEQUENCE_DELAYS_MS[3]).toBe(7 * 24 * 60 * 60 * 1000);
    expect(NURTURE_SEQUENCE_KEY).toBe("nurture-v1");
  });

  it("builds scheduled times from a start timestamp", () => {
    const start = new Date("2026-06-01T12:00:00.000Z");
    const times = buildNurtureScheduleTimes(start);

    expect(times).toHaveLength(4);
    expect(times[0]?.toISOString()).toBe("2026-06-01T13:00:00.000Z");
    expect(times[1]?.toISOString()).toBe("2026-06-02T12:00:00.000Z");
    expect(times[2]?.toISOString()).toBe("2026-06-04T12:00:00.000Z");
    expect(times[3]?.toISOString()).toBe("2026-06-08T12:00:00.000Z");
  });
});
