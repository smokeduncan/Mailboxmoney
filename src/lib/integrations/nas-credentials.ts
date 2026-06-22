import {
  assessNasConfig,
  NAS_CONFIG_FIELDS,
  type NasConfigAssessment,
  type NasConfigField,
} from "@/lib/integrations/nas-config";

const FORBIDDEN_BASE_URL_PATTERNS = [
  /zapier\.com/i,
  /hooks\.zapier/i,
  /make\.com/i,
  /integromat\.com/i,
  /webhook/i,
  /ngrok/i,
  /requestbin/i,
  /pipedream/i,
];

const FORBIDDEN_ENV_KEY_PATTERNS = [
  /^NAS_WEBHOOK/i,
  /^NAS_ZAPIER/i,
  /^ZAPIER_/i,
];

export type NasCredentialReadiness = "not_connected" | "misconfigured" | "ready" | "forbidden";

export type NasCredentialMetadata = {
  provider: "nas";
  source: "environment";
  configuredFields: NasConfigField[];
  missingFields: NasConfigField[];
  tokenConfigured: boolean;
  baseUrlHost: string | null;
  communityIdConfigured: boolean;
};

export type NasCredentialValidation = {
  readiness: NasCredentialReadiness;
  configuredFields: NasConfigField[];
  missingFields: NasConfigField[];
  issues: string[];
  metadata: NasCredentialMetadata;
};

function readNasEnvField(field: NasConfigField): string {
  return (process.env[field] ?? "").trim();
}

export function detectForbiddenNasCredentialEnv(): string | null {
  for (const [key, value] of Object.entries(process.env)) {
    if (!key || !value) continue;
    if (FORBIDDEN_ENV_KEY_PATTERNS.some((pattern) => pattern.test(key))) {
      return `Forbidden Nas integration env key: ${key}`;
    }
  }

  return null;
}

export function validateNasApiBaseUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "NAS_API_BASE_URL is required";

  if (FORBIDDEN_BASE_URL_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return "Nas API base URL must use official partner API endpoints only";
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return "Nas API base URL must use https";
    }
    return null;
  } catch {
    return "Nas API base URL is invalid";
  }
}

export function parseNasApiBaseUrlHost(value: string): string | null {
  try {
    return new URL(value.trim()).host;
  } catch {
    return null;
  }
}

export function validateNasApiTokenPresent(): string | null {
  if (!readNasEnvField("NAS_API_TOKEN")) {
    return "NAS_API_TOKEN is required";
  }
  return null;
}

export function validateNasCommunityId(value: string): string | null {
  if (!value.trim()) return "NAS_COMMUNITY_ID is required";
  return null;
}

export function buildNasCredentialMetadata(assessment: NasConfigAssessment = assessNasConfig()): NasCredentialMetadata {
  const baseUrl = readNasEnvField("NAS_API_BASE_URL");

  return {
    provider: "nas",
    source: "environment",
    configuredFields: assessment.configuredFields,
    missingFields: assessment.missingFields,
    tokenConfigured: assessment.configuredFields.includes("NAS_API_TOKEN"),
    baseUrlHost: baseUrl ? parseNasApiBaseUrlHost(baseUrl) : null,
    communityIdConfigured: assessment.configuredFields.includes("NAS_COMMUNITY_ID"),
  };
}

export function buildPersistedNasCredentialMetadata(
  metadata: NasCredentialMetadata = buildNasCredentialMetadata(),
) {
  return {
    provider: metadata.provider,
    source: metadata.source,
    configuredFields: metadata.configuredFields,
    missingFields: metadata.missingFields,
    tokenConfigured: metadata.tokenConfigured,
    baseUrlHost: metadata.baseUrlHost,
    communityIdConfigured: metadata.communityIdConfigured,
  };
}

export function validateNasCredentials(): NasCredentialValidation {
  const assessment = assessNasConfig();
  const metadata = buildNasCredentialMetadata(assessment);
  const issues: string[] = [];

  const forbidden = detectForbiddenNasCredentialEnv();
  if (forbidden) {
    issues.push(forbidden);
    return {
      readiness: "forbidden",
      configuredFields: assessment.configuredFields,
      missingFields: assessment.missingFields,
      issues,
      metadata,
    };
  }

  if (!assessment.hasAnyCredential) {
    return {
      readiness: "not_connected",
      configuredFields: assessment.configuredFields,
      missingFields: assessment.missingFields,
      issues,
      metadata,
    };
  }

  const baseUrl = readNasEnvField("NAS_API_BASE_URL");
  if (baseUrl) {
    const baseUrlIssue = validateNasApiBaseUrl(baseUrl);
    if (baseUrlIssue) {
      issues.push(baseUrlIssue);
      if (/official partner API endpoints only/i.test(baseUrlIssue)) {
        return {
          readiness: "forbidden",
          configuredFields: assessment.configuredFields,
          missingFields: assessment.missingFields,
          issues,
          metadata,
        };
      }
    }
  } else if (assessment.missingFields.includes("NAS_API_BASE_URL")) {
    issues.push("NAS_API_BASE_URL is required");
  }

  const tokenIssue = validateNasApiTokenPresent();
  if (tokenIssue && assessment.missingFields.includes("NAS_API_TOKEN")) {
    issues.push(tokenIssue);
  }

  const communityId = readNasEnvField("NAS_COMMUNITY_ID");
  if (communityId) {
    const communityIssue = validateNasCommunityId(communityId);
    if (communityIssue) issues.push(communityIssue);
  } else if (assessment.missingFields.includes("NAS_COMMUNITY_ID")) {
    issues.push("NAS_COMMUNITY_ID is required");
  }

  if (!assessment.isComplete || issues.length > 0) {
    return {
      readiness: "misconfigured",
      configuredFields: assessment.configuredFields,
      missingFields: assessment.missingFields,
      issues: [...new Set(issues)],
      metadata,
    };
  }

  return {
    readiness: "ready",
    configuredFields: assessment.configuredFields,
    missingFields: [],
    issues: [],
    metadata,
  };
}

export function toPublicNasCredentialPayload(validation: NasCredentialValidation) {
  return {
    provider: validation.metadata.provider,
    source: validation.metadata.source,
    readiness: validation.readiness,
    configuredFields: validation.configuredFields,
    missingFields: validation.missingFields,
    issues: validation.issues,
    tokenConfigured: validation.metadata.tokenConfigured,
    baseUrlHost: validation.metadata.baseUrlHost,
    communityIdConfigured: validation.metadata.communityIdConfigured,
  };
}

export function assertNasCredentialPayloadIsPublicSafe(payload: unknown, secretValues: string[] = []) {
  const serialized = JSON.stringify(payload);

  for (const secret of secretValues) {
    if (secret && serialized.includes(secret)) {
      throw new Error("Nas credential payload leaked a secret value");
    }
  }

  if (/"NAS_API_TOKEN"\s*:\s*"[^"]+"/.test(serialized)) {
    throw new Error("Nas credential payload must not include NAS_API_TOKEN values");
  }

  if (/Bearer\s+[A-Za-z0-9._-]+/.test(serialized)) {
    throw new Error("Nas credential payload must not include Authorization bearer values");
  }
}

export { NAS_CONFIG_FIELDS };
