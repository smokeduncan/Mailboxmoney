/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { checkHermesOutreachConsent } from "@/lib/crm/consent";

describe("Hermes outreach consent checks", () => {
  it("blocks execute-mode SMS without session consent or leadHasConsent flag", async () => {
    const blocked = await checkHermesOutreachConsent("sms.send", { mode: "execute" });
    expect(blocked).toMatch(/consent/i);
  });

  it("allows draft-mode SMS without consent", async () => {
    const blocked = await checkHermesOutreachConsent("sms.send", { mode: "draft" });
    expect(blocked).toBeNull();
  });

  it("allows execute-mode SMS when leadHasConsent is true", async () => {
    const blocked = await checkHermesOutreachConsent("sms.send", {
      mode: "execute",
      leadHasConsent: true,
    });
    expect(blocked).toBeNull();
  });

  it("ignores consent checks for non-outreach actions", async () => {
    const blocked = await checkHermesOutreachConsent("content.draft", { mode: "execute" });
    expect(blocked).toBeNull();
  });
});
