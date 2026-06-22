import { describe, expect, it } from "vitest";

import {

  buildConsentStateFromRecords,

  buildOptOutPlaceholder,

  consentBlockedMessage,

  hasConsentForChannel,

} from "@/lib/crm/consent";

import { recommendNextBestAction } from "@/lib/crm/next-action";



describe("consent gating", () => {

  it("blocks outbound recommendations without consent", () => {

    const result = recommendNextBestAction({

      intentClass: "unknown",

      pipelineStage: "hot",

      objections: [],

      interestSignals: [],

      consent: { email: false, sms: false, voice: false },

      doNotContact: false,

    });



    expect(result.executable).toBe(false);

    expect(result.blockedReason).toMatch(/consent/i);

  });



  it("allows in-chat guidance without outbound channel", () => {

    const result = recommendNextBestAction({

      intentClass: "product_buyer",

      pipelineStage: "engaged",

      objections: [],

      interestSignals: ["product_curiosity"],

      consent: { email: false, sms: false, voice: false },

      doNotContact: false,

    });



    expect(result.executable).toBe(true);

    expect(result.suggestedChannel).toBeNull();

  });



  it("blocks all outreach on do-not-contact", () => {

    const result = recommendNextBestAction({

      intentClass: "nurture",

      pipelineStage: "do_not_contact",

      objections: [],

      interestSignals: [],

      consent: { email: true, sms: true, voice: true },

      doNotContact: true,

    });



    expect(result.executable).toBe(false);

    expect(result.action).toMatch(/Do not contact/i);

  });



  it("checks channel-specific consent", () => {

    expect(hasConsentForChannel({ email: true, sms: false, voice: false }, "email")).toBe(true);

    expect(hasConsentForChannel({ email: true, sms: false, voice: false }, "sms")).toBe(false);

    expect(consentBlockedMessage("sms")).toMatch(/sms/i);

  });



  it("derives active consent from latest ledger records", () => {

    const active = buildConsentStateFromRecords([

      { channel: "sms", granted: true, revokedAt: null },

      { channel: "email", granted: false, revokedAt: new Date("2026-01-01") },

    ]);



    expect(active.sms).toBe(true);

    expect(active.email).toBe(false);

    expect(active.voice).toBe(false);

  });



  it("treats revoked grants as inactive even when granted flag is true", () => {

    const state = buildConsentStateFromRecords([

      { channel: "voice", granted: true, revokedAt: new Date("2026-02-01") },

    ]);



    expect(state.voice).toBe(false);

  });



  it("exposes opt-out placeholder copy", () => {

    expect(buildOptOutPlaceholder("sms")).toMatch(/STOP/i);

  });

});


