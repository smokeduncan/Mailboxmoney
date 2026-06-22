import { describe, expect, it } from "vitest";
import { mapDecisionToStatus, validateActionRequest } from "@/lib/hermes/registry";

describe("Hermes action registry helpers", () => {
  it("rejects unknown action types", () => {
    const result = validateActionRequest({ actionKey: "not.real" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/unknown/i);
    }
  });

  it("accepts known action requests", () => {
    const result = validateActionRequest({
      actionKey: "content.draft",
      summary: "Draft follow-up for hot lead",
      context: { mode: "draft" },
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.input.actionKey).toBe("content.draft");
    }
  });

  it("rejects malformed payload and context shapes", () => {
    expect(validateActionRequest({ actionKey: "content.draft", payload: [] }).ok).toBe(false);
    expect(validateActionRequest({ actionKey: "content.draft", context: [] }).ok).toBe(false);
  });

  it("rejects invalid policy modes at the registry boundary", () => {
    const result = validateActionRequest({
      actionKey: "content.draft",
      context: { mode: "sidequest" },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/context.mode/i);
    }
  });

  it("maps policy decisions to action statuses", () => {
    expect(mapDecisionToStatus("allowed")).toBe("executed");
    expect(mapDecisionToStatus("approval_required")).toBe("approval_required");
    expect(mapDecisionToStatus("blocked")).toBe("blocked");
  });
});
