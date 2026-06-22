export const COMMUNITY_PLATFORM_HEALTH_STATUSES = [
  "not_connected",
  "misconfigured",
  "connected",
  "error",
  "unsupported",
] as const;

export type CommunityPlatformHealthStatus = (typeof COMMUNITY_PLATFORM_HEALTH_STATUSES)[number];

export type CommunityPlatformHealth = {
  provider: "nas";
  status: CommunityPlatformHealthStatus;
  configured: boolean;
  configuredFields: string[];
  missingFields: string[];
  lastError: string | null;
  connectedAt: string | null;
  checkedAt: string;
  lastSuccessfulCheckAt: string | null;
};

export type CommunityReferralDestination = {
  externalId: string;
  url: string;
  repSlug: string;
};

export type CommunityOrder = {
  externalId: string;
  memberExternalId: string | null;
  amount: number | null;
  currency: string | null;
  status: string;
  createdAt: string;
};

export type CommunityMember = {
  externalId: string;
  displayName: string | null;
  email: string | null;
  joinedAt: string | null;
};

export type CommunityLeadSyncResult = {
  externalId: string | null;
  status: "synced" | "skipped" | "unsupported";
  message: string;
};

export type ConnectorMethodStatus = "ok" | "unsupported" | "not_connected" | "misconfigured" | "error";

export type ConnectorMethodResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: ConnectorMethodStatus; error: string };

export type CreateReferralDestinationInput = {
  repSlug: string;
  repProfileId: string;
  destinationUrl?: string;
};

export type CommunityOrdersInput = {
  since?: string;
  limit?: number;
};

export type CommunityMembersInput = {
  since?: string;
  limit?: number;
};

export type CommunityLeadSyncInput = {
  leadProfileId: string;
  displayName?: string | null;
  email?: string | null;
  phone?: string | null;
};

export interface CommunityPlatformConnector {
  readonly provider: "nas";
  getHealth(): Promise<CommunityPlatformHealth>;
  createReferralDestination(
    input: CreateReferralDestinationInput,
  ): Promise<ConnectorMethodResult<CommunityReferralDestination>>;
  getOrders(input?: CommunityOrdersInput): Promise<ConnectorMethodResult<CommunityOrder[]>>;
  getMembers(input?: CommunityMembersInput): Promise<ConnectorMethodResult<CommunityMember[]>>;
  syncLead(input: CommunityLeadSyncInput): Promise<ConnectorMethodResult<CommunityLeadSyncResult>>;
}
