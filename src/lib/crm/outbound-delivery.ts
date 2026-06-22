/**
 * Provider delivery helpers for a future live-send phase.
 * Email/SMS gates in Phase 07 Feature 03 do not call these functions.
 */
import { env, isTwilioConfigured } from "@/lib/env";

export type DeliveryResult =
  | { ok: true; providerRef: string | null; mode: "live" | "dry_run" }
  | { ok: false; error: string };

export async function deliverSmsMessage(input: {
  to: string;
  body: string;
}): Promise<DeliveryResult> {
  if (!isTwilioConfigured()) {
    return {
      ok: true,
      providerRef: `dry-run-sms-${Date.now()}`,
      mode: "dry_run",
    };
  }

  const params = new URLSearchParams({
    To: input.to,
    From: env.twilioPhoneNumber,
    Body: input.body,
  });

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    },
  );

  if (!response.ok) {
    const detail = await response.text();
    return { ok: false, error: `Twilio SMS failed (${response.status}): ${detail.slice(0, 240)}` };
  }

  const json = (await response.json()) as { sid?: string };
  return { ok: true, providerRef: json.sid ?? null, mode: "live" };
}

export async function deliverEmailMessage(input: {
  to: string;
  subject: string;
  body: string;
}): Promise<DeliveryResult> {
  void input;

  return {
    ok: true,
    providerRef: `dry-run-email-${Date.now()}`,
    mode: "dry_run",
  };
}
