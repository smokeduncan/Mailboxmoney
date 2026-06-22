/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  ensureHermesAuthorization,
  getHermesAuthorizationForRep,
  updateHermesAuthorizationForRep,
} from "@/lib/hermes/authorization";
import { buildDefaultAllowedActions } from "@/lib/hermes/defaults";
import { evaluateManifestAction } from "@/lib/hermes/policy";
import { DEFAULT_SPONSOR_SLUG } from "../../prisma/seed";
import { env } from "@/lib/env";

const hasDatabase = Boolean(env.databaseUrl);

describe.skipIf(!hasDatabase)("Hermes authorization manifest", () => {
  let ownerUserId = "";
  const temporaryOwnerIds: string[] = [];

  beforeAll(async () => {
    const owner = await prisma.user.findFirst({
      where: { profile: { slug: DEFAULT_SPONSOR_SLUG } },
      select: { id: true },
    });

    if (!owner) throw new Error("Seed owner missing");
    ownerUserId = owner.id;
  });

  afterAll(async () => {
    if (temporaryOwnerIds.length === 0) return;

    await prisma.hermesAuditLog
      .deleteMany({ where: { ownerUserId: { in: temporaryOwnerIds } } })
      .catch(() => undefined);
    await prisma.hermesAuthorization
      .deleteMany({ where: { ownerUserId: { in: temporaryOwnerIds } } })
      .catch(() => undefined);
    await prisma.repProfile
      .deleteMany({ where: { userId: { in: temporaryOwnerIds } } })
      .catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: { in: temporaryOwnerIds } } }).catch(() => undefined);
  });

  async function createTemporaryOwner(label: string) {
    const unique = Date.now();
    const owner = await prisma.user.create({
      data: {
        email: `hermes-auth-${label}-${unique}@rankhackers.io`,
        name: "Hermes Auth Owner",
        role: "OWNER",
        profile: {
          create: {
            slug: `hermes-auth-${label}-${unique}`,
            displayName: "Hermes Auth Owner",
          },
        },
      },
      include: { profile: true },
    });
    temporaryOwnerIds.push(owner.id);
    return owner;
  }

  it("creates safe defaults for a new owner", async () => {
    const owner = await createTemporaryOwner("defaults");

    const manifest = await ensureHermesAuthorization(owner.id);

    expect(manifest.ownerUserId).toBe(owner.id);
    expect(manifest.allowedActions["crm.observe"]).toBe("observe");
    expect(manifest.allowedActions["sms.send"]).toBe("approval_required");
    expect(manifest.allowedActions["genealogy.modify_placement"]).toBe("forbidden");
    expect(manifest.complianceSettings.requireLeadConsent).toBe(true);
    expect(manifest.executionEnabled).toBe(true);
  });

  it("loads manifest for rep slug and resolves org owner", async () => {
    const result = await getHermesAuthorizationForRep(DEFAULT_SPONSOR_SLUG);
    expect(result).not.toBeNull();
    expect(result?.manifest.ownerUserId).toBe(ownerUserId);
    expect(result?.canManage).toBe(true);
  });

  it("rejects invalid permission downgrades", async () => {
    const owner = await createTemporaryOwner("invalid");

    const result = await updateHermesAuthorizationForRep(
      owner.profile!.slug,
      { allowedActions: { "call.ai_outbound": "draft" } },
      "Test Owner",
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
    }
  });

  it("revokes and restores execution state", async () => {
    const owner = await createTemporaryOwner("revocation");

    const revoked = await updateHermesAuthorizationForRep(
      owner.profile!.slug,
      { revoked: true, revocationReason: "Integration test revocation" },
      "Test Owner",
    );

    expect(revoked.ok).toBe(true);
    if (revoked.ok) {
      expect(revoked.manifest.isRevoked).toBe(true);
      expect(revoked.manifest.executionEnabled).toBe(false);

      const blocked = evaluateManifestAction(revoked.manifest, "content.draft");
      expect(blocked.decision).toBe("blocked");
    }

    const restored = await updateHermesAuthorizationForRep(
      owner.profile!.slug,
      { revoked: false },
      "Test Owner",
    );

    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.manifest.isRevoked).toBe(false);
      expect(restored.manifest.executionEnabled).toBe(true);
    }
  });

  it("allows owner limit updates", async () => {
    const owner = await createTemporaryOwner("limits");

    const result = await updateHermesAuthorizationForRep(
      owner.profile!.slug,
      { limits: { maxDailyAiCalls: 2 } },
      "Test Owner",
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.manifest.limits.maxDailyAiCalls).toBe(2);
      expect(result.manifest.allowedActions).toEqual(buildDefaultAllowedActions());
    }
  });
});
