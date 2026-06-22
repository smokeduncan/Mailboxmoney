import { Prisma, type ConversionType } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  conversionConfirmation,
  intentToAutoConversion,
  sessionStatusForConversion,
} from "@/lib/conversion-routing";
import { env } from "@/lib/env";
import { getRepBySlug } from "@/lib/rep";
import { resolveSponsorUserId } from "@/lib/sponsor";

export type ConversionRecordView = {
  id: string;
  type: ConversionType;
  sessionId: string | null;
  sponsorId: string;
  amount: number | null;
  volume: number | null;
  createdAt: string;
  message: string;
  redirectUrl: string | null;
};

type RecordConversionInput = {
  sessionId?: string;
  repSlug?: string | null;
  type: ConversionType;
  amount?: number;
  volume?: number;
};

async function loadSession(sessionId: string) {
  return prisma.funnelSession.findUnique({
    where: { id: sessionId },
    include: {
      repProfile: {
        select: {
          slug: true,
          displayName: true,
        },
      },
    },
  });
}

async function loadSessionForRep(sessionId: string, expectedRepSlug: string) {
  const session = await prisma.funnelSession.findUnique({
    where: { id: sessionId },
    include: {
      repProfile: {
        select: {
          slug: true,
          displayName: true,
        },
      },
    },
  });

  if (!session || session.repProfile.slug !== expectedRepSlug) {
    return null;
  }

  return session;
}

async function findSessionConversion(sessionId: string, type: ConversionType) {
  return prisma.conversion.findFirst({
    where: {
      sessionId,
      type,
    },
    orderBy: { createdAt: "asc" },
  });
}

/** Create or return an existing conversion for this session + type (idempotent CTA). */
export async function recordConversion(
  input: RecordConversionInput,
): Promise<ConversionRecordView | null> {
  const session = input.sessionId ? await loadSession(input.sessionId) : null;
  if (input.sessionId && !session) return null;

  const rep = input.repSlug ? await getRepBySlug(input.repSlug) : null;
  if (input.repSlug && !rep) return null;

  if (session && rep && session.repProfile.slug !== rep.slug) return null;

  const attributionSlug = rep?.slug ?? session?.repProfile.slug ?? null;
  const sponsorId = await resolveSponsorUserId(attributionSlug);
  if (!sponsorId) return null;

  let conversion = input.sessionId
    ? await findSessionConversion(input.sessionId, input.type)
    : null;

  if (!conversion) {
    try {
      conversion = await prisma.conversion.create({
        data: {
          sessionId: input.sessionId,
          type: input.type,
          sponsorId,
          amount: input.amount,
          volume: input.volume,
        },
      });
    } catch (error) {
      if (
        input.sessionId &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        conversion = await findSessionConversion(input.sessionId, input.type);
      } else {
        throw error;
      }
    }
  }

  if (!conversion) return null;

  if (input.sessionId) {
    await prisma.funnelSession.update({
      where: { id: input.sessionId },
      data: { status: sessionStatusForConversion(input.type) },
    });
  }

  const redirectUrl =
    input.type === "purchase" && env.productCheckoutUrl ? env.productCheckoutUrl : null;
  const displayName = rep?.displayName ?? session?.repProfile.displayName ?? "Benjamin Smokovich";

  return {
    id: conversion.id,
    type: conversion.type,
    sessionId: conversion.sessionId,
    sponsorId: conversion.sponsorId,
    amount: conversion.amount,
    volume: conversion.volume,
    createdAt: conversion.createdAt.toISOString(),
    message: conversionConfirmation(input.type, displayName),
    redirectUrl,
  };
}

/** Passive nurture conversion when chat intent signals fence-sitting. */
export async function routeIntentConversion(
  sessionId: string,
  repSlug: string,
  intent: string | null,
): Promise<void> {
  const autoType = intentToAutoConversion(intent);
  if (!autoType) return;

  const sponsorId = await resolveSponsorUserId(repSlug);
  if (!sponsorId) return;

  const session = await loadSessionForRep(sessionId, repSlug);
  if (!session) return;
  if (session.status !== "active") return;

  const existing = await prisma.conversion.findFirst({
    where: { sessionId, type: autoType },
  });

  if (!existing) {
    await prisma.conversion.create({
      data: {
        sessionId,
        type: autoType,
        sponsorId,
      },
    });
  }

  await prisma.funnelSession.update({
    where: { id: sessionId },
    data: { status: "nurture" },
  });
}
