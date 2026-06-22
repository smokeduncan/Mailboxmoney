export const NAS_CONFIG_FIELDS = [
  "NAS_API_BASE_URL",
  "NAS_API_TOKEN",
  "NAS_COMMUNITY_ID",
] as const;

export type NasConfigField = (typeof NAS_CONFIG_FIELDS)[number];

export type NasConfigAssessment = {
  configuredFields: NasConfigField[];
  missingFields: NasConfigField[];
  hasAnyCredential: boolean;
  isComplete: boolean;
};

function readNasEnvField(field: NasConfigField): string {
  return (process.env[field] ?? "").trim();
}

export function assessNasConfig(): NasConfigAssessment {
  const configuredFields: NasConfigField[] = [];
  const missingFields: NasConfigField[] = [];

  for (const field of NAS_CONFIG_FIELDS) {
    if (readNasEnvField(field)) {
      configuredFields.push(field);
    } else {
      missingFields.push(field);
    }
  }

  return {
    configuredFields,
    missingFields,
    hasAnyCredential: configuredFields.length > 0,
    isComplete: missingFields.length === 0,
  };
}

export function readNasConnectorConfigFromEnv() {
  const assessment = assessNasConfig();
  if (!assessment.isComplete) return null;

  return {
    apiBaseUrl: readNasEnvField("NAS_API_BASE_URL"),
    apiToken: readNasEnvField("NAS_API_TOKEN"),
    communityId: readNasEnvField("NAS_COMMUNITY_ID"),
  };
}

export type NasConnectorConfig = {
  apiBaseUrl: string;
  apiToken: string;
  communityId: string;
};
