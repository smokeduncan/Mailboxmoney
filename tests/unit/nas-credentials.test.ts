import { afterEach, describe, expect, it } from "vitest";
import {
  assertNasCredentialPayloadIsPublicSafe,
  buildNasCredentialMetadata,
  buildPersistedNasCredentialMetadata,
  toPublicNasCredentialPayload,
  validateNasCredentials,
} from "@/lib/integrations/nas-credentials";

const ORIGINAL_ENV = { ...process.env };
const SECRET = "nas_super_secret_token_value";

function restoreEnv() {
  process.env = { ...ORIGINAL_ENV };
}

describe("Nas official credentials", () => {
  afterEach(() => {
    restoreEnv();
  });

  it("reports not_connected when no env credentials exist", () => {
    delete process.env.NAS_API_BASE_URL;
    delete process.env.NAS_API_TOKEN;
    delete process.env.NAS_COMMUNITY_ID;

    const validation = validateNasCredentials();
    expect(validation.readiness).toBe("not_connected");
    expect(validation.metadata.tokenConfigured).toBe(false);
  });

  it("reports misconfigured for partial credentials without exposing token values", () => {
    process.env.NAS_API_BASE_URL = "https://api.partner.nas.io";
    process.env.NAS_API_TOKEN = SECRET;
    delete process.env.NAS_COMMUNITY_ID;

    const validation = validateNasCredentials();
    const payload = toPublicNasCredentialPayload(validation);

    expect(validation.readiness).toBe("misconfigured");
    expect(validation.metadata.tokenConfigured).toBe(true);
    expect(validation.metadata.communityIdConfigured).toBe(false);
    expect(JSON.stringify(payload)).not.toContain(SECRET);
    assertNasCredentialPayloadIsPublicSafe(payload, [SECRET]);
  });

  it("reports ready for complete official credentials", () => {
    process.env.NAS_API_BASE_URL = "https://api.partner.nas.io";
    process.env.NAS_API_TOKEN = SECRET;
    process.env.NAS_COMMUNITY_ID = "community-1";

    const validation = validateNasCredentials();
    expect(validation.readiness).toBe("ready");
    expect(validation.metadata.baseUrlHost).toBe("api.partner.nas.io");
  });

  it("rejects forbidden webhook/Zapier configuration", () => {
    process.env.NAS_API_BASE_URL = "https://hooks.zapier.com/hooks/catch/123/abc";
    process.env.NAS_API_TOKEN = SECRET;
    process.env.NAS_COMMUNITY_ID = "community-1";

    const validation = validateNasCredentials();
    expect(validation.readiness).toBe("forbidden");
    expect(validation.issues[0]).toMatch(/official partner API/i);
  });

  it("rejects plaintext official API URLs before tokens can be used", () => {
    process.env.NAS_API_BASE_URL = "http://api.partner.nas.io";
    process.env.NAS_API_TOKEN = SECRET;
    process.env.NAS_COMMUNITY_ID = "community-1";

    const validation = validateNasCredentials();
    expect(validation.readiness).toBe("misconfigured");
    expect(validation.issues[0]).toMatch(/must use https/i);
  });

  it("persists only credential metadata, never secrets", () => {
    process.env.NAS_API_BASE_URL = "https://api.partner.nas.io";
    process.env.NAS_API_TOKEN = SECRET;
    process.env.NAS_COMMUNITY_ID = "community-1";

    const metadata = buildPersistedNasCredentialMetadata(buildNasCredentialMetadata());
    expect(metadata.tokenConfigured).toBe(true);
    expect(metadata.baseUrlHost).toBe("api.partner.nas.io");
    expect(JSON.stringify(metadata)).not.toContain(SECRET);
    assertNasCredentialPayloadIsPublicSafe(metadata, [SECRET]);
  });
});
