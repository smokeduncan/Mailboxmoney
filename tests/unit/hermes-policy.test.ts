import { describe, expect, it } from "vitest";
import {
  HERMES_FORBIDDEN_ACTION_KEYS,
  isForbiddenAction,
  mapActionLevelToPolicyDecision,
} from "@/lib/hermes/policy";

describe("Hermes policy helpers", () => {
  it("maps action levels to policy decisions", () => {
    expect(mapActionLevelToPolicyDecision("observe")).toBe("allowed");
    expect(mapActionLevelToPolicyDecision("draft")).toBe("allowed");
    expect(mapActionLevelToPolicyDecision("recommend")).toBe("allowed");
    expect(mapActionLevelToPolicyDecision("execute_with_limits")).toBe("allowed");
    expect(mapActionLevelToPolicyDecision("approval_required")).toBe("approval_required");
    expect(mapActionLevelToPolicyDecision("forbidden")).toBe("blocked");
  });

  it("recognizes forbidden genealogy placement actions", () => {
    expect(HERMES_FORBIDDEN_ACTION_KEYS).toContain("genealogy.modify_placement");
    expect(isForbiddenAction("genealogy.modify_placement")).toBe(true);
  });
});
