import { describe, expect, it } from "vitest";
import { appendOptOutLanguage, buildFollowUpMessage } from "@/lib/crm/outbound-gates";

describe("outbound message gates", () => {
  it("appends opt-out language placeholders", () => {
    const sms = appendOptOutLanguage("Hello there", "sms");
    const email = appendOptOutLanguage("Hello there", "email");

    expect(sms).toMatch(/STOP/i);
    expect(email).toMatch(/opt out/i);
  });

  it("does not duplicate opt-out footer", () => {
    const body = appendOptOutLanguage("Already includes STOP language", "sms");
    expect(body.split("STOP").length).toBe(2);
  });

  it("builds channel-specific follow-up templates", () => {
    const email = buildFollowUpMessage({
      channel: "email",
      leadName: "Alex",
      repName: "Benjamin",
      stepIndex: 2,
    });
    const sms = buildFollowUpMessage({
      channel: "sms",
      leadName: "Alex",
      repName: "Benjamin",
      stepIndex: 2,
    });

    expect(email.subject).toMatch(/Following up/i);
    expect(email.body).toMatch(/Alex/);
    expect(sms.subject).toBeNull();
    expect(sms.body).toMatch(/Rankhackers/);
  });
});
