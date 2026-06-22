import { describe, expect, it } from "vitest";
import { buildVoiceCallScript } from "@/lib/crm/voice-gates";

describe("voice call gates", () => {
  it("builds a compliant voice call script", () => {
    const script = buildVoiceCallScript({
      leadName: "Alex",
      repName: "Benjamin",
      stepIndex: 2,
    });

    expect(script).toMatch(/Alex/);
    expect(script).toMatch(/Rankhackers/);
    expect(script).toMatch(/step 2/i);
  });

  it("uses a generic greeting when lead name is missing", () => {
    const script = buildVoiceCallScript({
      leadName: null,
      repName: "Benjamin",
    });

    expect(script).toMatch(/Hi there/);
  });
});
