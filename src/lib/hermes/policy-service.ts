import { getHermesAuthorizationForRep } from "@/lib/hermes/authorization";
import { checkHermesOutreachConsent } from "@/lib/crm/consent";
import {
  evaluateHermesAction,
  type HermesActionContext,
  type HermesPolicyEvaluation,
} from "@/lib/hermes/policy";
import { getHermesDailyUsage } from "@/lib/hermes/policy-usage";
import type { HermesActionKey } from "@/lib/hermes/types";

export async function evaluateHermesActionForRep(
  repSlug: string,
  actionKey: HermesActionKey,
  context?: HermesActionContext,
): Promise<{ evaluation: HermesPolicyEvaluation; ownerUserId: string } | null> {
  const authz = await getHermesAuthorizationForRep(repSlug);
  if (!authz) return null;

  const usage = await getHermesDailyUsage(authz.manifest.ownerUserId);
  let evaluation = evaluateHermesAction(authz.manifest, actionKey, { context, usage });

  const consentBlockedReason = await checkHermesOutreachConsent(actionKey, context ?? {}, repSlug);
  if (consentBlockedReason && evaluation.decision !== "blocked") {
    evaluation = {
      ...evaluation,
      level: "forbidden",
      decision: "blocked",
      blockedReason: consentBlockedReason,
      complianceNotes: [...evaluation.complianceNotes, "Lead consent ledger check failed."],
    };
  }

  return {
    evaluation,
    ownerUserId: authz.manifest.ownerUserId,
  };
}
