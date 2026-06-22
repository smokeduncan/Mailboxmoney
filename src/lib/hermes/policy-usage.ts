import { prisma } from "@/lib/db";
import type { HermesDailyUsage } from "@/lib/hermes/policy";

const OUTBOUND_MESSAGE_ACTIONS = new Set(["sms.send"]);
const AI_CALL_ACTIONS = new Set(["call.ai_outbound"]);
const AD_SPEND_ACTIONS = new Set(["ads.paid_launch", "ads.spend_change"]);
const BULK_OUTREACH_ACTIONS = new Set(["outreach.bulk"]);

function startOfUtcDay(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function readPayloadNumber(payload: unknown, key: string): number {
  if (!payload || typeof payload !== "object") return 0;
  const value = (payload as Record<string, unknown>)[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export async function getHermesDailyUsage(ownerUserId?: string): Promise<HermesDailyUsage> {
  const since = startOfUtcDay();

  const actions = await prisma.hermesAction.findMany({
    where: {
      createdAt: { gte: since },
      ...(ownerUserId
        ? {
            payload: {
              path: ["ownerUserId"],
              equals: ownerUserId,
            },
          }
        : {}),
      status: { in: ["pending", "allowed", "approval_required", "executed"] },
    },
    select: {
      actionType: true,
      payload: true,
    },
  });

  const usage: HermesDailyUsage = {
    outboundMessages: 0,
    aiCalls: 0,
    adSpendUsd: 0,
    bulkOutreachRecipients: 0,
  };

  for (const action of actions) {
    if (OUTBOUND_MESSAGE_ACTIONS.has(action.actionType)) {
      usage.outboundMessages += 1;
    }
    if (AI_CALL_ACTIONS.has(action.actionType)) {
      usage.aiCalls += 1;
    }
    if (AD_SPEND_ACTIONS.has(action.actionType)) {
      usage.adSpendUsd += readPayloadNumber(action.payload, "adSpendUsd");
    }
    if (BULK_OUTREACH_ACTIONS.has(action.actionType)) {
      usage.bulkOutreachRecipients += readPayloadNumber(action.payload, "recipientCount") || 1;
    }
  }

  return usage;
}
