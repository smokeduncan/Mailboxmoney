import { prisma } from "@/lib/db";
import type {
  CommunityLeadSyncInput,
  CommunityLeadSyncResult,
  CommunityMembersInput,
  CommunityMember,
  CommunityOrdersInput,
  CommunityOrder,
  CommunityPlatformConnector,
  CommunityPlatformHealth,
  CommunityReferralDestination,
  ConnectorMethodResult,
  CreateReferralDestinationInput,
} from "@/lib/integrations/community-platform";
import {
  assessNasConfig,
  readNasConnectorConfigFromEnv,
  type NasConfigAssessment,
  type NasConnectorConfig,
} from "@/lib/integrations/nas-config";
import {
  buildNasCredentialMetadata,
  buildPersistedNasCredentialMetadata,
  detectForbiddenNasCredentialEnv,
  validateNasApiBaseUrl,
  validateNasCredentials,
} from "@/lib/integrations/nas-credentials";
import {
  createNasReferralDestination,
  getNasMembers,
  getNasOrders,
  syncNasLead,
} from "@/lib/integrations/nas-sync";
import { redactSecretsFromText } from "@/lib/integrations/redact";
import type { IntegrationStatus, Prisma } from "@prisma/client";

export type { NasConnectorConfig } from "@/lib/integrations/nas-config";

export type NasConnectorDeps = {
  fetchImpl?: typeof fetch;
  now?: () => Date;
  persist?: boolean;
};

export function readNasConnectorConfig(): NasConnectorConfig | null {
  return readNasConnectorConfigFromEnv();
}

export function detectForbiddenNasIntegrationConfig(): string | null {
  const envForbidden = detectForbiddenNasCredentialEnv();
  if (envForbidden) return envForbidden;

  const baseUrl = (process.env.NAS_API_BASE_URL ?? "").trim();
  if (!baseUrl) return null;

  const issue = validateNasApiBaseUrl(baseUrl);
  if (issue && /official partner API endpoints only/i.test(issue)) {
    return issue;
  }

  return null;
}

function safeErrorMessage(message: string, secrets: string[]): string {
  return redactSecretsFromText(message, secrets);
}

function buildOfficialHealthUrl(baseUrl: string): string {
  const normalized = baseUrl.replace(/\/$/, "");
  return `${normalized}/health`;
}

function buildBaseHealth(
  assessment: NasConfigAssessment,
  checkedAt: string,
  lastSuccessfulCheckAt: string | null = null,
): Pick<
  CommunityPlatformHealth,
  "provider" | "configured" | "configuredFields" | "missingFields" | "checkedAt" | "lastSuccessfulCheckAt"
> {
  return {
    provider: "nas",
    configured: assessment.hasAnyCredential,
    configuredFields: assessment.configuredFields,
    missingFields: assessment.missingFields,
    checkedAt,
    lastSuccessfulCheckAt,
  };
}

function mapHealthStatusToIntegrationStatus(status: CommunityPlatformHealth["status"]): IntegrationStatus {
  switch (status) {
    case "connected":
      return "connected";
    case "error":
      return "error";
    case "misconfigured":
      return "misconfigured";
    case "unsupported":
      return "unsupported";
    default:
      return "not_connected";
  }
}

export class NasConnector implements CommunityPlatformConnector {
  readonly provider = "nas" as const;

  private readonly fetchImpl: typeof fetch;
  private readonly now: () => Date;
  private readonly persist: boolean;

  constructor(deps: NasConnectorDeps = {}) {
    this.fetchImpl = deps.fetchImpl ?? fetch;
    this.now = deps.now ?? (() => new Date());
    this.persist = deps.persist ?? true;
  }

  private syncDeps() {
    return { fetchImpl: this.fetchImpl, now: this.now, persist: this.persist };
  }

  async getHealth(): Promise<CommunityPlatformHealth> {
    const checkedAt = this.now().toISOString();
    const credentialValidation = validateNasCredentials();
    const assessment = assessNasConfig();
    const base = buildBaseHealth(assessment, checkedAt);

    if (credentialValidation.readiness === "forbidden") {
      return {
        ...base,
        status: "error",
        lastError: credentialValidation.issues[0] ?? "Forbidden Nas credential configuration",
        connectedAt: null,
      };
    }

    if (credentialValidation.readiness === "not_connected") {
      return {
        ...base,
        status: "not_connected",
        configured: false,
        lastError: null,
        connectedAt: null,
      };
    }

    if (credentialValidation.readiness === "misconfigured") {
      return {
        ...base,
        status: "misconfigured",
        lastError:
          credentialValidation.issues[0] ??
          `Missing required Nas env fields: ${credentialValidation.missingFields.join(", ")}`,
        connectedAt: null,
      };
    }

    const config = readNasConnectorConfig();
    if (!config) {
      return {
        ...base,
        status: "misconfigured",
        lastError: "Nas official credentials are incomplete",
        connectedAt: null,
      };
    }

    const secrets = [config.apiToken];

    try {
      const response = await this.fetchImpl(buildOfficialHealthUrl(config.apiBaseUrl), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${config.apiToken}`,
          Accept: "application/json",
          "X-Nas-Community-Id": config.communityId,
        },
        signal: AbortSignal.timeout(5000),
      });

      if (response.status === 501 || response.status === 404) {
        const body = await response.text().catch(() => "");
        const message = safeErrorMessage(
          body || "Official Nas health endpoint is not supported for this partner account",
          secrets,
        );

        return {
          ...base,
          status: "unsupported",
          lastError: message,
          connectedAt: null,
        };
      }

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        const message = safeErrorMessage(
          body || `Official Nas health check failed (${response.status})`,
          secrets,
        );

        return {
          ...base,
          status: "error",
          lastError: message,
          connectedAt: null,
        };
      }

      return {
        ...base,
        status: "connected",
        lastError: null,
        connectedAt: checkedAt,
        lastSuccessfulCheckAt: checkedAt,
      };
    } catch (error) {
      const message = safeErrorMessage(
        error instanceof Error ? error.message : "Official Nas health check failed",
        secrets,
      );

      return {
        ...base,
        status: "error",
        lastError: message,
        connectedAt: null,
      };
    }
  }

  async createReferralDestination(
    input: CreateReferralDestinationInput,
  ): Promise<ConnectorMethodResult<CommunityReferralDestination>> {
    return createNasReferralDestination(input, this.syncDeps());
  }

  async getOrders(input?: CommunityOrdersInput): Promise<ConnectorMethodResult<CommunityOrder[]>> {
    return getNasOrders(input, this.syncDeps());
  }

  async getMembers(input?: CommunityMembersInput): Promise<ConnectorMethodResult<CommunityMember[]>> {
    return getNasMembers(input, this.syncDeps());
  }

  async syncLead(input: CommunityLeadSyncInput): Promise<ConnectorMethodResult<CommunityLeadSyncResult>> {
    return syncNasLead(input, this.syncDeps());
  }
}

let defaultConnector: NasConnector | null = null;

export function getNasConnector(deps?: NasConnectorDeps): NasConnector {
  if (!deps) {
    if (!defaultConnector) {
      defaultConnector = new NasConnector();
    }
    return defaultConnector;
  }

  return new NasConnector(deps);
}

export async function syncNasIntegrationConnectionHealth(
  connector: CommunityPlatformConnector = getNasConnector(),
) {
  const health = await connector.getHealth();
  const checkedAt = new Date(health.checkedAt);
  const connectedAt = health.connectedAt ? new Date(health.connectedAt) : null;
  const lastSuccessfulCheckAt = health.lastSuccessfulCheckAt
    ? new Date(health.lastSuccessfulCheckAt)
    : null;

  const status = mapHealthStatusToIntegrationStatus(health.status);

  const credentialMetadata = buildPersistedNasCredentialMetadata(buildNasCredentialMetadata());

  const connection = await prisma.integrationConnection.upsert({
    where: { provider: "nas" },
    update: {
      status,
      lastError: health.lastError,
      connectedAt,
      lastCheckedAt: checkedAt,
      lastSuccessfulCheckAt,
      credentials: credentialMetadata,
    },
    create: {
      provider: "nas",
      status,
      lastError: health.lastError,
      connectedAt,
      lastCheckedAt: checkedAt,
      lastSuccessfulCheckAt,
      credentials: credentialMetadata,
    },
  });

  const existingSyncState = await prisma.nasSyncState.findUnique({
    where: { connectionId: connection.id },
  });

  const existingState =
    existingSyncState?.state &&
    typeof existingSyncState.state === "object" &&
    !Array.isArray(existingSyncState.state)
      ? (existingSyncState.state as Record<string, unknown>)
      : {};

  const healthStatePatch: Record<string, unknown> = {
    ...credentialMetadata,
    checkedAt: health.checkedAt,
    lastSuccessfulCheckAt: health.lastSuccessfulCheckAt,
  };

  const mergedState: Record<string, unknown> = {
    ...existingState,
    ...healthStatePatch,
  };

  await prisma.nasSyncState.upsert({
    where: { connectionId: connection.id },
    update: {
      state: mergedState as Prisma.InputJsonValue,
    },
    create: {
      connectionId: connection.id,
      lastSyncStatus: health.status,
      state: {
        ...healthStatePatch,
      } as Prisma.InputJsonValue,
    },
  });

  return health;
}

export function toPublicNasHealth(health: CommunityPlatformHealth) {
  return {
    provider: health.provider,
    status: health.status,
    configured: health.configured,
    configuredFields: health.configuredFields,
    missingFields: health.missingFields,
    lastError: health.lastError,
    connectedAt: health.connectedAt,
    checkedAt: health.checkedAt,
    lastSuccessfulCheckAt: health.lastSuccessfulCheckAt,
  };
}

export async function getPersistedNasHealthSnapshot() {
  const connection = await prisma.integrationConnection.findUnique({
    where: { provider: "nas" },
    include: { nasSyncState: true },
  });

  if (!connection) return null;

  const state =
    connection.nasSyncState?.state &&
    typeof connection.nasSyncState.state === "object" &&
    !Array.isArray(connection.nasSyncState.state)
      ? (connection.nasSyncState.state as Record<string, unknown>)
      : {};

  const credentials =
    connection.credentials &&
    typeof connection.credentials === "object" &&
    !Array.isArray(connection.credentials)
      ? (connection.credentials as Record<string, unknown>)
      : {};

  const configuredFields = Array.isArray(credentials.configuredFields)
    ? (credentials.configuredFields as string[])
    : [];
  const missingFields = Array.isArray(credentials.missingFields)
    ? (credentials.missingFields as string[])
    : [];

  return {
    provider: "nas" as const,
    status: connection.status,
    configured: configuredFields.length > 0,
    configuredFields,
    missingFields,
    tokenConfigured: credentials.tokenConfigured === true,
    baseUrlHost: typeof credentials.baseUrlHost === "string" ? credentials.baseUrlHost : null,
    lastError: connection.lastError,
    connectedAt: connection.connectedAt?.toISOString() ?? null,
    checkedAt:
      typeof state.checkedAt === "string"
        ? state.checkedAt
        : connection.lastCheckedAt?.toISOString() ?? null,
    lastSuccessfulCheckAt:
      typeof state.lastSuccessfulCheckAt === "string"
        ? state.lastSuccessfulCheckAt
        : connection.lastSuccessfulCheckAt?.toISOString() ?? null,
  };
}
