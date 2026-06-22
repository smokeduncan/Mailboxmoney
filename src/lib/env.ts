/**
 * Typed environment access for Rankhackers.io.
 * Secrets live in `.env.local` / `.env` only — never commit real values.
 */

import { assessNasConfig } from "@/lib/integrations/nas-config";

const DEFAULT_SPONSOR_SLUG = "benjamin-smokovich";
const DEFAULT_APP_BASE_URL = "https://rankhackers.io";

export const env = {
  databaseUrl: process.env.DATABASE_URL ?? "",
  shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL ?? "",

  openaiApiKey: process.env.OPENAI_API_KEY ?? "",

  defaultSponsorSlug: process.env.DEFAULT_SPONSOR_SLUG ?? DEFAULT_SPONSOR_SLUG,
  appBaseUrl:
    process.env.APP_BASE_URL ??
    process.env.NEXT_PUBLIC_APP_BASE_URL ??
    DEFAULT_APP_BASE_URL,
  productCheckoutUrl: process.env.PRODUCT_CHECKOUT_URL ?? "",

  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID ?? "",
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN ?? "",
  twilioPhoneNumber: process.env.TWILIO_PHONE_NUMBER ?? "",

  nasApiBaseUrl: process.env.NAS_API_BASE_URL ?? "",
  nasApiToken: process.env.NAS_API_TOKEN ?? "",
  nasCommunityId: process.env.NAS_COMMUNITY_ID ?? "",

  hermesApiUrl: process.env.HERMES_API_URL ?? "",
  hermesApiKey: process.env.HERMES_API_KEY ?? "",
  hermesProjectCwd: process.env.HERMES_PROJECT_CWD ?? "",

  cronSecret: process.env.CRON_SECRET ?? "",
} as const;

/** Keys every developer should have in `.env.local` (see `.env.example`). */
export const ENV_TEMPLATE_KEYS = [
  "DATABASE_URL",
  "SHADOW_DATABASE_URL",
  "OPENAI_API_KEY",
  "DEFAULT_SPONSOR_SLUG",
  "APP_BASE_URL",
  "PRODUCT_CHECKOUT_URL",
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_PHONE_NUMBER",
  "NAS_API_BASE_URL",
  "NAS_API_TOKEN",
  "NAS_COMMUNITY_ID",
  "HERMES_API_URL",
  "HERMES_API_KEY",
  "HERMES_PROJECT_CWD",
] as const;

export function isDatabaseConfigured(): boolean {
  return env.databaseUrl.length > 0;
}

export function isOpenAiConfigured(): boolean {
  return env.openaiApiKey.length > 0;
}

export function isTwilioConfigured(): boolean {
  return Boolean(env.twilioAccountSid && env.twilioAuthToken && env.twilioPhoneNumber);
}

export function isNasConnectorConfigured(): boolean {
  return assessNasConfig().isComplete;
}

export function isHermesConfigured(): boolean {
  return Boolean(env.hermesApiUrl);
}

export function isCronConfigured(): boolean {
  return env.cronSecret.length > 0;
}
