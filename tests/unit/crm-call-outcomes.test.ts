import { describe, expect, it } from "vitest";
import {
  CALL_OUTCOME_DISPOSITIONS,
  isCallOutcomeDisposition,
} from "@/lib/crm/call-outcomes";

describe("call outcome helpers", () => {
  it("recognizes supported dispositions", () => {
    for (const disposition of CALL_OUTCOME_DISPOSITIONS) {
      expect(isCallOutcomeDisposition(disposition)).toBe(true);
    }
    expect(isCallOutcomeDisposition("invalid_disposition")).toBe(false);
  });

  it("includes common outcome categories", () => {
    expect(CALL_OUTCOME_DISPOSITIONS).toContain("converted_purchase");
    expect(CALL_OUTCOME_DISPOSITIONS).toContain("callback_requested");
    expect(CALL_OUTCOME_DISPOSITIONS).toContain("voicemail");
  });
});
