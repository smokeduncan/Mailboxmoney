import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import type {
  CommunityLeadSyncInput,
  CommunityLeadSyncResult,
  CommunityMember,
  CommunityMembersInput,
  CommunityOrder,
  CommunityOrdersInput,
  CommunityReferralDestination,
  ConnectorMethodResult,
  CreateReferralDestinationInput,
} from "@/lib/integrations/community-platform";
import type { NasConnectorConfig } from "@/lib/integrations/nas-config";
import {
  buildPersistedNasCredentialMetadata,
  buildNasCredentialMetadata,
  validateNasCredentials,
} from "@/lib/integrations/nas-credentials";
import { redactSecretsFromText } from "@/lib/integrations/redact";
import { readNasConnectorConfigFromEnv } from "@/lib/integrations/nas-config";

export type NasSyncMethod =
  | "createReferralDestination"
  | "getOrders"
  | "getMembers"
  | "syncLead";

export type NasSyncDeps = {
  fetchImpl?: typeof fetch;
  now?: () => Date;
  persist?: boolean;
};

type SyncAccess<T> =
  | { ok: true; config: NasConnectorConfig; secrets: string[] }
  | { ok: false; result: ConnectorMethodResult<T> };

function misconfigured<T>(message: string): ConnectorMethodResult<T> {
  return { ok: false, status: "misconfigured", error: message };
}

function notConnected<T>(message: string): ConnectorMethodResult<T> {
  return { ok: false, status: "not_connected", error: message };
}

function unsupported<T>(method: NasSyncMethod): ConnectorMethodResult<T> {
  return {
    ok: false,
    status: "unsupported",
    error: `Official Nas API does not support ${method} for this partner account`,
  };
}

function syncError<T>(message: string): ConnectorMethodResult<T> {
  return { ok: false, status: "error", error: message };
}

function mapSyncResultToIntegrationStatus(
  result: ConnectorMethodResult<unknown>,
): "connected" | "error" | "misconfigured" | "not_connected" | "unsupported" {
  if (result.ok) return "connected" as const;

  switch (result.status) {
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

export function resolveNasSyncAccess<T>(): SyncAccess<T> {
  const validation = validateNasCredentials();

  if (validation.readiness === "not_connected") {
    return { ok: false, result: notConnected("Nas official credentials are not configured") };
  }

  if (validation.readiness === "forbidden") {
    return {
      ok: false,
      result: syncError(validation.issues[0] ?? "Forbidden Nas credential configuration"),
    };
  }

  if (validation.readiness === "misconfigured") {
    return {
      ok: false,
      result: misconfigured(validation.issues[0] ?? "Nas official credentials are incomplete"),
    };
  }

  const config = readNasConnectorConfigFromEnv();
  if (!config) {
    return { ok: false, result: misconfigured("Nas official credentials are incomplete") };
  }

  return { ok: true, config, secrets: [config.apiToken] };
}

function buildOfficialApiUrl(baseUrl: string, path: string): string {
  const normalized = baseUrl.replace(/\/$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${normalized}${normalizedPath}`;
}

function safeErrorMessage(message: string, secrets: string[]): string {
  return redactSecretsFromText(message, secrets);
}

function buildOfficialHeaders(config: NasConnectorConfig): HeadersInit {
  return {
    Authorization: `Bearer ${config.apiToken}`,
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-Nas-Community-Id": config.communityId,
  };
}

async function officialNasRequest<T>(input: {
  config: NasConnectorConfig;
  secrets: string[];
  path: string;
  method?: string;
  body?: unknown;
  fetchImpl: typeof fetch;
  syncMethod: NasSyncMethod;
}): Promise<ConnectorMethodResult<T>> {
  try {
    const response = await input.fetchImpl(buildOfficialApiUrl(input.config.apiBaseUrl, input.path), {
      method: input.method ?? "GET",
      headers: buildOfficialHeaders(input.config),
      body: input.body === undefined ? undefined : JSON.stringify(input.body),
      signal: AbortSignal.timeout(10000),
    });

    if (response.status === 404 || response.status === 501) {
      return unsupported<T>(input.syncMethod);
    }

    const rawBody = await response.text().catch(() => "");

    if (!response.ok) {
      return syncError<T>(
        safeErrorMessage(rawBody || `Official Nas API request failed (${response.status})`, input.secrets),
      );
    }

    if (!rawBody.trim()) {
      return syncError<T>("Official Nas API returned an empty response");
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return syncError<T>("Official Nas API returned invalid JSON");
    }

    return { ok: true, data: parsed as T };
  } catch (error) {
    return syncError<T>(
      safeErrorMessage(
        error instanceof Error ? error.message : "Official Nas API request failed",
        input.secrets,
      ),
    );
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function mapReferralDestination(
  payload: unknown,
  input: CreateReferralDestinationInput,
): CommunityReferralDestination | null {
  const record = asRecord(payload);
  if (!record) return null;

  const externalId = readString(record.externalId) ?? readString(record.id);
  const url = readString(record.url) ?? readString(record.destinationUrl);
  const repSlug = readString(record.repSlug) ?? input.repSlug;

  if (!externalId || !url) return null;

  return { externalId, url, repSlug };
}

function mapOrder(record: Record<string, unknown>): CommunityOrder | null {
  const externalId = readString(record.externalId) ?? readString(record.id);
  if (!externalId) return null;

  return {
    externalId,
    memberExternalId: readString(record.memberExternalId) ?? readString(record.memberId),
    amount: readNumber(record.amount),
    currency: readString(record.currency),
    status: readString(record.status) ?? "unknown",
    createdAt: readString(record.createdAt) ?? new Date().toISOString(),
  };
}

function mapMember(record: Record<string, unknown>): CommunityMember | null {
  const externalId = readString(record.externalId) ?? readString(record.id);
  if (!externalId) return null;

  return {
    externalId,
    displayName: readString(record.displayName) ?? readString(record.name),
    email: readString(record.email),
    joinedAt: readString(record.joinedAt) ?? readString(record.createdAt),
  };
}

function mapOrdersPayload(payload: unknown): CommunityOrder[] | null {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(asRecord(payload)?.items)
      ? (asRecord(payload)!.items as unknown[])
      : null;

  if (!list) return null;

  return list
    .map((item) => (asRecord(item) ? mapOrder(item) : null))
    .filter((item): item is CommunityOrder => item !== null);
}

function mapMembersPayload(payload: unknown): CommunityMember[] | null {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(asRecord(payload)?.items)
      ? (asRecord(payload)!.items as unknown[])
      : null;

  if (!list) return null;

  return list
    .map((item) => (asRecord(item) ? mapMember(item) : null))
    .filter((item): item is CommunityMember => item !== null);
}

function mapLeadSyncPayload(payload: unknown): CommunityLeadSyncResult | null {
  const record = asRecord(payload);
  if (!record) return null;

  const statusValue = readString(record.status);
  const status =
    statusValue === "synced" || statusValue === "skipped" || statusValue === "unsupported"
      ? statusValue
      : "synced";

  return {
    externalId: readString(record.externalId) ?? readString(record.id),
    status,
    message: readString(record.message) ?? "Lead sync completed",
  };
}

export async function persistNasSyncOutcome(input: {
  method: NasSyncMethod;
  result: ConnectorMethodResult<unknown>;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const credentialMetadata = buildPersistedNasCredentialMetadata(buildNasCredentialMetadata());
  const config = readNasConnectorConfigFromEnv();
  const secrets = config?.apiToken ? [config.apiToken] : [];
  const persistedError =
    input.result.ok || !input.result.error
      ? null
      : redactSecretsFromText(input.result.error, secrets);
  const status = input.result.ok
    ? "ok"
    : input.result.status === "unsupported"
      ? "unsupported"
      : input.result.status;

  const connection = await prisma.integrationConnection.upsert({
    where: { provider: "nas" },
    update: {
      status: mapSyncResultToIntegrationStatus(input.result),
      lastError: persistedError,
      lastCheckedAt: now,
      credentials: credentialMetadata,
    },
    create: {
      provider: "nas",
      status: mapSyncResultToIntegrationStatus(input.result),
      lastError: persistedError,
      lastCheckedAt: now,
      credentials: credentialMetadata,
    },
  });

  const syncPatch: Record<string, unknown> = {
    ...credentialMetadata,
    lastMethod: input.method,
    lastSyncStatus: status,
    lastError: persistedError,
    lastSyncedAt: now.toISOString(),
  };

  if (input.method === "getOrders") {
    syncPatch.lastOrdersSyncAt = now.toISOString();
  }

  if (input.method === "getMembers") {
    syncPatch.lastMembersSyncAt = now.toISOString();
  }

  await prisma.nasSyncState.upsert({
    where: { connectionId: connection.id },
    update: {
      lastSyncedAt: now,
      lastOrdersSyncAt: input.method === "getOrders" ? now : undefined,
      lastMembersSyncAt: input.method === "getMembers" ? now : undefined,
      lastSyncStatus: status,
      state: syncPatch as Prisma.InputJsonValue,
    },
    create: {
      connectionId: connection.id,
      lastSyncedAt: now,
      lastOrdersSyncAt: input.method === "getOrders" ? now : undefined,
      lastMembersSyncAt: input.method === "getMembers" ? now : undefined,
      lastSyncStatus: status,
      state: syncPatch as Prisma.InputJsonValue,
    },
  });
}

async function persistIfEnabled(
  deps: NasSyncDeps,
  input: { method: NasSyncMethod; result: ConnectorMethodResult<unknown> },
) {
  if (deps.persist === false) return;
  await persistNasSyncOutcome({ ...input, now: deps.now?.() });
}

export async function createNasReferralDestination(
  input: CreateReferralDestinationInput,
  deps: NasSyncDeps = {},
): Promise<ConnectorMethodResult<CommunityReferralDestination>> {
  const access = resolveNasSyncAccess<CommunityReferralDestination>();
  if (!access.ok) {
    await persistIfEnabled(deps, { method: "createReferralDestination", result: access.result });
    return access.result;
  }

  const response = await officialNasRequest<unknown>({
    config: access.config,
    secrets: access.secrets,
    path: "/referral-destinations",
    method: "POST",
    body: {
      repSlug: input.repSlug,
      repProfileId: input.repProfileId,
      destinationUrl: input.destinationUrl,
    },
    fetchImpl: deps.fetchImpl ?? fetch,
    syncMethod: "createReferralDestination",
  });

  if (!response.ok) {
    await persistIfEnabled(deps, { method: "createReferralDestination", result: response });
    return response;
  }

  const mapped = mapReferralDestination(response.data, input);
  if (!mapped) {
    const result = unsupported<CommunityReferralDestination>("createReferralDestination");
    await persistIfEnabled(deps, { method: "createReferralDestination", result });
    return result;
  }

  const result: ConnectorMethodResult<CommunityReferralDestination> = { ok: true, data: mapped };
  await persistIfEnabled(deps, { method: "createReferralDestination", result });
  return result;
}

export async function getNasOrders(
  input: CommunityOrdersInput = {},
  deps: NasSyncDeps = {},
): Promise<ConnectorMethodResult<CommunityOrder[]>> {
  const access = resolveNasSyncAccess<CommunityOrder[]>();
  if (!access.ok) {
    await persistIfEnabled(deps, { method: "getOrders", result: access.result });
    return access.result;
  }

  const params = new URLSearchParams();
  if (input.since) params.set("since", input.since);
  if (input.limit) params.set("limit", String(input.limit));
  const query = params.toString();

  const response = await officialNasRequest<unknown>({
    config: access.config,
    secrets: access.secrets,
    path: query ? `/orders?${query}` : "/orders",
    fetchImpl: deps.fetchImpl ?? fetch,
    syncMethod: "getOrders",
  });

  if (!response.ok) {
    await persistIfEnabled(deps, { method: "getOrders", result: response });
    return response;
  }

  const mapped = mapOrdersPayload(response.data);
  if (!mapped) {
    const result = unsupported<CommunityOrder[]>("getOrders");
    await persistIfEnabled(deps, { method: "getOrders", result });
    return result;
  }

  const result: ConnectorMethodResult<CommunityOrder[]> = { ok: true, data: mapped };
  await persistIfEnabled(deps, { method: "getOrders", result });
  return result;
}

export async function getNasMembers(
  input: CommunityMembersInput = {},
  deps: NasSyncDeps = {},
): Promise<ConnectorMethodResult<CommunityMember[]>> {
  const access = resolveNasSyncAccess<CommunityMember[]>();
  if (!access.ok) {
    await persistIfEnabled(deps, { method: "getMembers", result: access.result });
    return access.result;
  }

  const params = new URLSearchParams();
  if (input.since) params.set("since", input.since);
  if (input.limit) params.set("limit", String(input.limit));
  const query = params.toString();

  const response = await officialNasRequest<unknown>({
    config: access.config,
    secrets: access.secrets,
    path: query ? `/members?${query}` : "/members",
    fetchImpl: deps.fetchImpl ?? fetch,
    syncMethod: "getMembers",
  });

  if (!response.ok) {
    await persistIfEnabled(deps, { method: "getMembers", result: response });
    return response;
  }

  const mapped = mapMembersPayload(response.data);
  if (!mapped) {
    const result = unsupported<CommunityMember[]>("getMembers");
    await persistIfEnabled(deps, { method: "getMembers", result });
    return result;
  }

  const result: ConnectorMethodResult<CommunityMember[]> = { ok: true, data: mapped };
  await persistIfEnabled(deps, { method: "getMembers", result });
  return result;
}

export async function syncNasLead(
  input: CommunityLeadSyncInput,
  deps: NasSyncDeps = {},
): Promise<ConnectorMethodResult<CommunityLeadSyncResult>> {
  const access = resolveNasSyncAccess<CommunityLeadSyncResult>();
  if (!access.ok) {
    await persistIfEnabled(deps, { method: "syncLead", result: access.result });
    return access.result;
  }

  const response = await officialNasRequest<unknown>({
    config: access.config,
    secrets: access.secrets,
    path: "/leads/sync",
    method: "POST",
    body: {
      leadProfileId: input.leadProfileId,
      displayName: input.displayName ?? null,
      email: input.email ?? null,
      phone: input.phone ?? null,
    },
    fetchImpl: deps.fetchImpl ?? fetch,
    syncMethod: "syncLead",
  });

  if (!response.ok) {
    await persistIfEnabled(deps, { method: "syncLead", result: response });
    return response;
  }

  const mapped = mapLeadSyncPayload(response.data);
  if (!mapped) {
    const result = unsupported<CommunityLeadSyncResult>("syncLead");
    await persistIfEnabled(deps, { method: "syncLead", result });
    return result;
  }

  const result: ConnectorMethodResult<CommunityLeadSyncResult> = { ok: true, data: mapped };
  await persistIfEnabled(deps, { method: "syncLead", result });
  return result;
}

export function toPublicNasSyncResult<T>(result: ConnectorMethodResult<T>, secretValues: string[] = []) {
  if (result.ok) {
    return { ok: true as const, data: result.data };
  }

  return {
    ok: false as const,
    status: result.status,
    error: redactSecretsFromText(result.error, secretValues),
  };
}
