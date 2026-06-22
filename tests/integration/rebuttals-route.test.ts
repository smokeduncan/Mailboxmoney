/** @vitest-environment node */
import "./load-env";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST } from "@/app/api/rebuttals/match/route";
import { env } from "@/lib/env";
import { prisma } from "@/lib/db";
import { seedDefaultRebuttals } from "@/lib/rebuttal";

const hasDatabase = Boolean(env.databaseUrl);

describe.skipIf(!hasDatabase)("POST /api/rebuttals/match", () => {
  beforeAll(async () => {
    await seedDefaultRebuttals();
  });

  afterAll(async () => {
    await prisma.rebuttal.updateMany({ data: { usageCount: 0 } });
  });

  it("matches price objections", async () => {
    const response = await POST(
      new Request("http://localhost/api/rebuttals/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "That sounds too expensive" }),
      }),
    );

    expect(response.status).toBe(200);
    const json = (await response.json()) as {
      matched: boolean;
      rebuttal?: { title: string; matchedTag: string; script: string };
    };

    expect(json.matched).toBe(true);
    expect(json.rebuttal?.title).toContain("too expensive");
    expect(json.rebuttal?.matchedTag).toBeTruthy();
    expect(json.rebuttal?.script).toMatch(/price matters/i);
  });

  it("matches scam skepticism", async () => {
    const response = await POST(
      new Request("http://localhost/api/rebuttals/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Is this a pyramid scam?" }),
      }),
    );

    expect(response.status).toBe(200);
    const json = (await response.json()) as {
      matched: boolean;
      rebuttal?: { title: string; script: string };
    };

    expect(json.matched).toBe(true);
    expect(json.rebuttal?.title).toContain("scam or pyramid");
    expect(json.rebuttal?.script).toMatch(/results vary/i);
  });

  it("increments usage count when recordUsage is true", async () => {
    const matchResponse = await POST(
      new Request("http://localhost/api/rebuttals/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "I'm skeptical — sounds fake" }),
      }),
    );

    const matched = (await matchResponse.json()) as {
      matched: boolean;
      rebuttal?: { id: string; usageCount: number };
    };

    expect(matched.matched).toBe(true);
    const rebuttalId = matched.rebuttal?.id;
    expect(rebuttalId).toBeTruthy();

    const before = matched.rebuttal?.usageCount ?? 0;

    const recordResponse = await POST(
      new Request("http://localhost/api/rebuttals/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "I'm skeptical — sounds fake", recordUsage: true }),
      }),
    );

    const recorded = (await recordResponse.json()) as {
      matched: boolean;
      rebuttal?: { usageCount: number };
    };

    expect(recorded.matched).toBe(true);
    expect(recorded.rebuttal?.usageCount).toBe(before + 1);
  });
});
