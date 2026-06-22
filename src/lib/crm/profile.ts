import type { LeadPipelineStage, LeadTaskStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getRepBySlug } from "@/lib/rep";
import { collectOrgUserIds } from "@/lib/dashboard/tree";
import { getConsentState } from "@/lib/crm/consent";
import { recommendNextBestAction } from "@/lib/crm/next-action";
import { mapLeadProfileView, type LeadProfileView } from "@/lib/crm/profile-map";
import { CRM_SEED_DISPLAY_NAMES } from "@/lib/crm/seed-demo-leads";
import { recordStageChange } from "@/lib/crm/sync";

export type LeadDetailView = LeadProfileView & {
  tasks: Array<{
    id: string;
    title: string;
    description: string | null;
    status: LeadTaskStatus;
    channel: string | null;
    requiresConsent: boolean;
    blockedByConsent: boolean;
    dueAt: string | null;
    createdAt: string;
  }>;
  notes: Array<{ id: string; content: string; author: string; createdAt: string }>;
  stageHistory: Array<{
    id: string;
    fromStage: string | null;
    toStage: string;
    reason: string | null;
    changedBy: string;
    createdAt: string;
  }>;
  extractions: Array<{
    id: string;
    field: string;
    value: string;
    confidence: number;
    evidence: string;
    source: string;
    createdAt: string;
  }>;
  messages: Array<{
    id: string;
    role: string;
    content: string;
    createdAt: string;
  }>;
};

export async function listCrmLeads(
  repSlug: string,
  filters?: {
    stage?: string;
    intent?: string;
    scoreBand?: string;
    objection?: string;
    consent?: string;
  },
): Promise<{ repSlug: string; leads: LeadProfileView[] } | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const orgUserIds = await collectOrgUserIds(rep.userId);
  const profiles = await prisma.repProfile.findMany({
    where: { userId: { in: orgUserIds } },
    select: { id: true },
  });
  const profileIds = profiles.map((item) => item.id);

  const unsyncedSessions = await prisma.funnelSession.findMany({
    where: {
      repProfileId: { in: profileIds },
      leadProfile: { is: null },
    },
    select: { id: true },
    take: 25,
  });

  const { syncLeadProfileFromSession } = await import("@/lib/crm/sync");
  for (const session of unsyncedSessions) {
    await syncLeadProfileFromSession(session.id, "backfill");
  }

  const where: Prisma.LeadProfileWhereInput = {
    repProfileId: { in: profileIds },
  };

  if (filters?.stage) where.pipelineStage = filters.stage as LeadPipelineStage;
  if (filters?.intent) where.intentClass = filters.intent as never;
  if (filters?.scoreBand) where.scoreBand = filters.scoreBand as never;
  if (filters?.objection) where.objections = { has: filters.objection };

  const rows = await prisma.leadProfile.findMany({
    where,
    include: {
      session: {
        include: {
          messages: { orderBy: { createdAt: "asc" } },
          repProfile: { select: { slug: true, displayName: true } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });

  const leads: LeadProfileView[] = [];

  for (const row of rows) {
    const consent = await getConsentState(row.sessionId);
    const nextAction = recommendNextBestAction({
      intentClass: row.intentClass,
      pipelineStage: row.pipelineStage,
      objections: row.objections,
      interestSignals: row.interestSignals,
      consent,
      doNotContact: row.doNotContact,
    });

    if (filters?.consent === "email" && !consent.email) continue;
    if (filters?.consent === "sms" && !consent.sms) continue;
    if (filters?.consent === "voice" && !consent.voice) continue;
    if (filters?.consent === "missing" && (consent.email || consent.sms || consent.voice)) continue;

    leads.push(mapLeadProfileView(row, row.session, consent, nextAction));
  }

  leads.sort((a, b) => {
    const aSeed = CRM_SEED_DISPLAY_NAMES.indexOf(a.displayName ?? "");
    const bSeed = CRM_SEED_DISPLAY_NAMES.indexOf(b.displayName ?? "");
    if (aSeed !== -1 && bSeed !== -1) return aSeed - bSeed;
    if (aSeed !== -1) return -1;
    if (bSeed !== -1) return 1;
    return (a.displayName ?? "").localeCompare(b.displayName ?? "");
  });

  return { repSlug, leads };
}

export async function getCrmLeadDetail(repSlug: string, leadId: string): Promise<LeadDetailView | null> {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const orgUserIds = await collectOrgUserIds(rep.userId);
  const repProfiles = await prisma.repProfile.findMany({
    where: { userId: { in: orgUserIds } },
    select: { id: true },
  });

  const row = await prisma.leadProfile.findFirst({
    where: {
      id: leadId,
      repProfileId: { in: repProfiles.map((item) => item.id) },
    },
    include: {
      session: {
        include: {
          messages: { orderBy: { createdAt: "asc" } },
          repProfile: { select: { slug: true, displayName: true } },
        },
      },
      tasks: { orderBy: { createdAt: "desc" } },
      notes: { orderBy: { createdAt: "desc" } },
      stageHistory: { orderBy: { createdAt: "desc" }, take: 20 },
      extractions: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });

  if (!row) return null;

  const consent = await getConsentState(row.sessionId);
  const nextAction = recommendNextBestAction({
    intentClass: row.intentClass,
    pipelineStage: row.pipelineStage,
    objections: row.objections,
    interestSignals: row.interestSignals,
    consent,
    doNotContact: row.doNotContact,
  });

  const base = mapLeadProfileView(row, row.session, consent, nextAction);

  return {
    ...base,
    tasks: row.tasks.map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      channel: task.channel,
      requiresConsent: task.requiresConsent,
      blockedByConsent: task.blockedByConsent,
      dueAt: task.dueAt?.toISOString() ?? null,
      createdAt: task.createdAt.toISOString(),
    })),
    notes: row.notes.map((note) => ({
      id: note.id,
      content: note.content,
      author: note.author,
      createdAt: note.createdAt.toISOString(),
    })),
    stageHistory: row.stageHistory.map((item) => ({
      id: item.id,
      fromStage: item.fromStage,
      toStage: item.toStage,
      reason: item.reason,
      changedBy: item.changedBy,
      createdAt: item.createdAt.toISOString(),
    })),
    extractions: row.extractions.map((item) => ({
      id: item.id,
      field: item.field,
      value: item.value,
      confidence: item.confidence,
      evidence: item.evidence,
      source: item.source,
      createdAt: item.createdAt.toISOString(),
    })),
    messages: row.session.messages.map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content.replace(/\[crm-seed\]\s*/gi, ""),
      createdAt: message.createdAt.toISOString(),
    })),
  };
}

export async function updateCrmLead(
  repSlug: string,
  leadId: string,
  input: Partial<{
    displayName: string;
    email: string;
    phone: string;
    location: string;
    timezone: string;
    preferredContact: string;
    pipelineStage: LeadPipelineStage;
    intentClass: string;
  }>,
  changedBy: string,
) {
  const detail = await getCrmLeadDetail(repSlug, leadId);
  if (!detail) return null;

  const locked = new Set<string>();
  const data: Prisma.LeadProfileUpdateInput = {};

  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    locked.add(key);
    (data as Record<string, unknown>)[key] = value;
  }

  if (input.pipelineStage && input.pipelineStage !== detail.pipelineStage) {
    await recordStageChange({
      leadProfileId: leadId,
      fromStage: detail.pipelineStage,
      toStage: input.pipelineStage,
      reason: "Rep manual update",
      changedBy,
    });
  }

  const lockList = [
    "displayName",
    "email",
    "phone",
    "location",
    "timezone",
    "preferredContact",
    "pipelineStage",
    "intentClass",
  ].filter((field) => locked.has(field));

  await prisma.leadProfile.update({
    where: { id: leadId },
    data: {
      ...data,
      repLockedFields: {
        set: [...new Set([...(await prisma.leadProfile.findUnique({ where: { id: leadId }, select: { repLockedFields: true } }))?.repLockedFields ?? [], ...lockList])],
      },
    },
  });

  return getCrmLeadDetail(repSlug, leadId);
}

export async function createLeadTask(
  repSlug: string,
  leadId: string,
  input: { title: string; description?: string; channel?: string; dueAt?: string },
  createdBy: string,
) {
  const detail = await getCrmLeadDetail(repSlug, leadId);
  if (!detail) return null;

  const consent = detail.consent;
  const channel = input.channel as "email" | "sms" | "voice" | undefined;
  const requiresConsent = channel === "email" || channel === "sms" || channel === "voice";
  const blockedByConsent =
    (channel === "email" && !consent.email) ||
    (channel === "sms" && !consent.sms) ||
    (channel === "voice" && !consent.voice);

  await prisma.leadTask.create({
    data: {
      leadProfileId: leadId,
      title: input.title,
      description: input.description,
      channel: channel as never,
      requiresConsent,
      blockedByConsent: Boolean(requiresConsent && blockedByConsent),
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      createdBy,
    },
  });

  return getCrmLeadDetail(repSlug, leadId);
}

export async function createLeadNote(
  repSlug: string,
  leadId: string,
  input: { content: string; author: string },
) {
  const detail = await getCrmLeadDetail(repSlug, leadId);
  if (!detail) return null;

  await prisma.leadNote.create({
    data: {
      leadProfileId: leadId,
      content: input.content,
      author: input.author,
    },
  });

  return getCrmLeadDetail(repSlug, leadId);
}

export async function getPipelineSummary(repSlug: string) {
  const rep = await getRepBySlug(repSlug);
  if (!rep) return null;

  const orgUserIds = await collectOrgUserIds(rep.userId);
  const repProfiles = await prisma.repProfile.findMany({
    where: { userId: { in: orgUserIds } },
    select: { id: true },
  });

  const rows = await prisma.leadProfile.groupBy({
    by: ["pipelineStage"],
    where: { repProfileId: { in: repProfiles.map((item) => item.id) } },
    _count: { _all: true },
  });

  return {
    repSlug,
    stages: rows.map((row) => ({
      stage: row.pipelineStage,
      count: row._count._all,
    })),
  };
}
