import { describe, expect, it } from "vitest";
import {
  buildHermesOperatorInstructions,
  parseHermesRunEvent,
} from "@/lib/hermes/client";

describe("hermes client helpers", () => {
  it("parses message delta events", () => {
    const event = parseHermesRunEvent({
      event: "message.delta",
      delta: "Hello",
    });

    expect(event).toEqual({ event: "message.delta", delta: "Hello" });
  });

  it("parses completed and failed run events", () => {
    expect(
      parseHermesRunEvent({
        event: "run.completed",
        output: "Done",
      }),
    ).toEqual({ event: "run.completed", output: "Done" });

    expect(
      parseHermesRunEvent({
        event: "run.failed",
        error: "Model error",
      }),
    ).toEqual({ event: "run.failed", error: "Model error" });
  });

  it("builds operator instructions with rep context", () => {
    const instructions = buildHermesOperatorInstructions({
      repSlug: "benjamin-smokovich",
      displayName: "Benjamin Smokovich",
      ownerUserId: "owner-123",
      executionEnabled: true,
    });

    expect(instructions).toContain("benjamin-smokovich");
    expect(instructions).toContain("owner-123");
    expect(instructions).toContain("Execution enabled: yes");
    expect(instructions).toContain("Do not modify genealogy placement");
  });
});
