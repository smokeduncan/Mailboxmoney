import type { FollowUpChannel, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

import { collectOrgUserIds } from "@/lib/dashboard/tree";

import { getRepBySlug } from "@/lib/rep";

import type { ConsentState } from "@/lib/crm/types";

import type { HermesActionKey } from "@/lib/hermes/types";

import type { HermesActionContext, HermesPolicyMode } from "@/lib/hermes/policy";



export const CONSENT_CHANNELS = ["email", "sms", "voice"] as const;

export type ConsentChannel = (typeof CONSENT_CHANNELS)[number];



const MAX_CAPTURED_TEXT_LENGTH = 1000;



export const HERMES_OUTREACH_CONSENT_ACTIONS: Partial<Record<HermesActionKey, ConsentChannel>> = {

  "email.send": "email",

  "sms.send": "sms",

  "call.ai_outbound": "voice",

  "outreach.bulk": "sms",

};



export type ConsentRecordView = {

  id: string;

  sessionId: string | null;

  leadProfileId: string | null;

  repProfileId: string | null;

  channel: ConsentChannel;

  granted: boolean;

  source: string;

  capturedText: string | null;

  context: Record<string, unknown> | null;

  recordedBy: string | null;

  revokedAt: string | null;

  createdAt: string;

};



export function isConsentChannel(value: string): value is ConsentChannel {

  return (CONSENT_CHANNELS as readonly string[]).includes(value);

}



export function channelToFollowUp(channel: ConsentChannel): FollowUpChannel {

  if (channel === "email") return "email";

  if (channel === "sms") return "sms";

  return "voice";

}



export function followUpToConsentChannel(channel: FollowUpChannel): ConsentChannel {

  if (channel === "email") return "email";

  if (channel === "sms") return "sms";

  return "voice";

}



function truncateCapturedText(value: string | undefined): string | null {

  const trimmed = value?.trim();

  if (!trimmed) return null;

  if (trimmed.length <= MAX_CAPTURED_TEXT_LENGTH) return trimmed;

  return `${trimmed.slice(0, MAX_CAPTURED_TEXT_LENGTH - 1)}…`;

}



function mapConsentRow(row: {

  id: string;

  sessionId: string | null;

  leadProfileId: string | null;

  repProfileId: string | null;

  channel: string;

  granted: boolean;

  source: string;

  capturedText: string | null;

  context: unknown;

  recordedBy: string | null;

  revokedAt: Date | null;

  createdAt: Date;

}): ConsentRecordView {

  return {

    id: row.id,

    sessionId: row.sessionId,

    leadProfileId: row.leadProfileId,

    repProfileId: row.repProfileId,

    channel: row.channel as ConsentChannel,

    granted: row.granted,

    source: row.source,

    capturedText: row.capturedText,

    context:

      row.context && typeof row.context === "object" && !Array.isArray(row.context)

        ? (row.context as Record<string, unknown>)

        : null,

    recordedBy: row.recordedBy,

    revokedAt: row.revokedAt?.toISOString() ?? null,

    createdAt: row.createdAt.toISOString(),

  };

}



function latestRecordIsActive(

  record: { granted: boolean; revokedAt: Date | null } | undefined,

): boolean {

  if (!record) return false;

  return record.granted === true && record.revokedAt === null;

}



export function buildConsentStateFromRecords(

  records: Array<{ channel: string; granted: boolean; revokedAt: Date | null }>,

): ConsentState {

  const state: ConsentState = { email: false, sms: false, voice: false };



  for (const channel of CONSENT_CHANNELS) {

    const latest = records.find((record) => record.channel === channel);

    state[channel] = latestRecordIsActive(latest);

  }



  return state;

}



export async function getConsentState(sessionId: string): Promise<ConsentState> {

  const records = await prisma.consentRecord.findMany({

    where: { sessionId },

    orderBy: { createdAt: "desc" },

    select: { channel: true, granted: true, revokedAt: true },

  });



  return buildConsentStateFromRecords(records);

}



export async function hasActiveConsent(sessionId: string, channel: ConsentChannel): Promise<boolean> {

  const latest = await prisma.consentRecord.findFirst({

    where: { sessionId, channel },

    orderBy: { createdAt: "desc" },

    select: { granted: true, revokedAt: true },

  });



  return latestRecordIsActive(latest ?? undefined);

}



export async function sessionBelongsToRepOrg(repSlug: string, sessionId: string): Promise<boolean> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return false;

  const session = await prisma.funnelSession.findUnique({
    where: { id: sessionId },
    select: {
      repProfile: {
        select: {
          userId: true,
        },
      },
    },
  });

  if (!session) return false;

  const orgUserIds = await collectOrgUserIds(rep.userId);
  return orgUserIds.includes(session.repProfile.userId);
}

export async function hasActiveConsentForRepSession(
  repSlug: string,
  sessionId: string,
  channel: ConsentChannel,
): Promise<boolean> {
  const scoped = await sessionBelongsToRepOrg(repSlug, sessionId);
  if (!scoped) return false;

  return hasActiveConsent(sessionId, channel);
}

export async function resolveConsentScope(sessionId: string) {
  const session = await prisma.funnelSession.findUnique({

    where: { id: sessionId },

    select: {

      repProfileId: true,

      leadProfile: { select: { id: true } },

    },

  });



  if (!session) return null;



  return {

    repProfileId: session.repProfileId,

    leadProfileId: session.leadProfile?.id ?? null,

  };

}



export async function recordConsent(input: {

  sessionId: string;

  channel: ConsentChannel;

  granted: boolean;

  source: string;

  capturedText?: string;

  context?: Record<string, unknown>;

  recordedBy?: string;

  leadProfileId?: string | null;

  repProfileId?: string | null;

}) {

  const scope = await resolveConsentScope(input.sessionId);



  return prisma.consentRecord.create({

    data: {

      sessionId: input.sessionId,

      channel: input.channel,

      granted: input.granted,

      source: input.source,

      capturedText: truncateCapturedText(input.capturedText),

      context: input.context ? (input.context as Prisma.InputJsonValue) : undefined,

      recordedBy: input.recordedBy ?? null,

      leadProfileId: input.leadProfileId ?? scope?.leadProfileId ?? null,

      repProfileId: input.repProfileId ?? scope?.repProfileId ?? null,

      revokedAt: input.granted ? null : new Date(),

    },

  });

}



export async function revokeConsent(input: {

  sessionId: string;

  channel: ConsentChannel;

  source: string;

  capturedText?: string;

  recordedBy?: string;

}) {

  return recordConsent({

    sessionId: input.sessionId,

    channel: input.channel,

    granted: false,

    source: input.source,

    capturedText: input.capturedText,

    recordedBy: input.recordedBy,

  });

}



export async function listConsentRecordsForSession(sessionId: string): Promise<ConsentRecordView[]> {

  const rows = await prisma.consentRecord.findMany({

    where: { sessionId },

    orderBy: { createdAt: "desc" },

    take: 100,

  });



  return rows.map(mapConsentRow);

}



export async function listConsentRecordsForRep(repSlug: string): Promise<ConsentRecordView[]> {

  const rep = await getRepBySlug(repSlug);

  if (!rep) return [];



  const orgUserIds = await collectOrgUserIds(rep.userId);

  const profiles = await prisma.repProfile.findMany({

    where: { userId: { in: orgUserIds } },

    select: { id: true },

  });

  const profileIds = profiles.map((profile) => profile.id);



  const rows = await prisma.consentRecord.findMany({

    where: { repProfileId: { in: profileIds } },

    orderBy: { createdAt: "desc" },

    take: 200,

  });



  return rows.map(mapConsentRow);

}



export function hasConsentForChannel(state: ConsentState, channel: FollowUpChannel | null): boolean {

  if (!channel) return true;

  if (channel === "email") return state.email;

  if (channel === "sms") return state.sms;

  return state.voice;

}



export function consentBlockedMessage(channel: FollowUpChannel): string {

  return `Outbound ${channel} requires explicit prospect consent before it can be recommended or executed.`;

}



export async function assertOutreachConsent(

  sessionId: string,

  channel: ConsentChannel,

): Promise<{ ok: true } | { ok: false; reason: string }> {

  const active = await hasActiveConsent(sessionId, channel);

  if (active) return { ok: true };



  return {

    ok: false,

    reason: consentBlockedMessage(channelToFollowUp(channel)),

  };

}



function isExecuteMode(mode: HermesPolicyMode | undefined): boolean {

  return mode === "execute" || mode === undefined;

}



export async function checkHermesOutreachConsent(

  actionKey: HermesActionKey,

  context: HermesActionContext = {},

  repSlug?: string,
): Promise<string | null> {

  const channel = HERMES_OUTREACH_CONSENT_ACTIONS[actionKey];

  if (!channel) return null;



  const mode = context.mode ?? "execute";

  if (!isExecuteMode(mode)) return null;



  if (context.sessionId) {

    const active = repSlug

      ? await hasActiveConsentForRepSession(repSlug, context.sessionId, channel)

      : await hasActiveConsent(context.sessionId, channel);
    if (!active) {

      return consentBlockedMessage(channelToFollowUp(channel));

    }

    return null;

  }



  if (context.leadHasConsent !== true) {

    return consentBlockedMessage(channelToFollowUp(channel));

  }



  return null;

}



/** Placeholder for future opt-out webhook / STOP keyword handling. */

export function buildOptOutPlaceholder(channel: ConsentChannel): string {

  return `Reply STOP to opt out of future ${channel} messages.`;

}


