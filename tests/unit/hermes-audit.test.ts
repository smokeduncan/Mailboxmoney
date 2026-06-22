/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  HERMES_AUDIT_EVENT_TYPES,
  buildHermesAuditDetail,
  isHermesAuditEventType,
  redactAuditDetail,
  sanitizeAuditObject,
  writeHermesAuditLog,
} from "@/lib/hermes/audit";
import type { HermesPolicyEvaluation } from "@/lib/hermes/policy";

describe("Hermes audit writer", () => {
  it("accepts only known event types", async () => {
    for (const eventType of HERMES_AUDIT_EVENT_TYPES) {
      expect(isHermesAuditEventType(eventType)).toBe(true);
    }

    expect(isHermesAuditEventType("unknown.event")).toBe(false);
  });

  it("rejects unknown event types when writing", async () => {
    await expect(
      writeHermesAuditLog({
        ownerUserId: "owner-1",
        eventType: "unknown.event" as "policy.decision",
        detail: {},
      }),
    ).rejects.toThrow(/Unknown Hermes audit event type/);
  });

  it("redacts secrets, tokens, and credential fields", () => {
    const detail = redactAuditDetail({
      ownerUserId: "owner-1",
      summary: "Safe summary",
      OPENAI_API_KEY: "test-openai-api-key",
      dashboardAccessToken: "no0dSpoBX0g2795CfW2tmRTJNAYeCLiH",
      authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.test",
      nested: {
        apiKey: "nested-secret",
        message: "Hello there",
      },
    });

    expect(detail.OPENAI_API_KEY).toBe("[REDACTED]");
    expect(detail.dashboardAccessToken).toBe("[REDACTED]");
    expect(detail.authorization).toBe("[REDACTED]");
    expect((detail.nested as Record<string, unknown>).apiKey).toBe("[REDACTED]");
    expect((detail.nested as Record<string, unknown>).message).toBe("Hello there");
  });

  it("truncates oversized chat text without breaking JSON", () => {
    const longText = "x".repeat(900);
    const sanitized = sanitizeAuditObject({
      messageSummary: longText,
      summary: longText,
    });

    expect(typeof sanitized.messageSummary).toBe("string");
    expect((sanitized.messageSummary as string).length).toBeLessThanOrEqual(500);
    expect(() => JSON.stringify(sanitized)).not.toThrow();
  });

  it("builds detail with policy fields and null actionId for chat events", () => {
    const evaluation: HermesPolicyEvaluation = {
      actionKey: "sms.send",
      level: "approval_required",
      decision: "approval_required",
      blockedReason: null,
      requiresApproval: true,
      complianceNotes: ["Consent required"],
    };

    const detail = buildHermesAuditDetail({
      ownerUserId: "owner-1",
      repSlug: "benjamin-smokovich",
      actionKey: "sms.send",
      actionId: null,
      actor: "Benjamin Smokovich",
      evaluation,
      summary: "Follow up SMS",
      targetId: "lead-123",
    });

    expect(detail.ownerUserId).toBe("owner-1");
    expect(detail.repSlug).toBe("benjamin-smokovich");
    expect(detail.actionKey).toBe("sms.send");
    expect(detail.actionId).toBeNull();
    expect(detail.decision).toBe("approval_required");
    expect(detail.riskLevel).toBe("high");
    expect(detail.summary).toBe("Follow up SMS");
    expect(detail.targetId).toBe("lead-123");
    expect(detail.complianceNotes).toEqual(["Consent required"]);
  });
});
