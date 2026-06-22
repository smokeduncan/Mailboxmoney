import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";
import { ENV_TEMPLATE_KEYS } from "@/lib/env";

describe("environment template", () => {
  it("documents every env key in .env.example", () => {
    const example = readFileSync(resolve(".env.example"), "utf8");

    for (const key of ENV_TEMPLATE_KEYS) {
      expect(example).toContain(`${key}=`);
    }
  });

  it("documents official Nas connector env keys in .env.example", () => {
    const example = readFileSync(resolve(".env.example"), "utf8");
    expect(example).toContain('NAS_API_BASE_URL=""');
    expect(example).toContain('NAS_API_TOKEN=""');
    expect(example).toContain('NAS_COMMUNITY_ID=""');
  });

  it("does not include Zapier or webhook Nas glue variables", () => {
    const example = readFileSync(resolve(".env.example"), "utf8");
    expect(example).not.toContain("NAS_WEBHOOK");
    expect(example).not.toContain("NAS_PARTNER_API_ENABLED");
    expect(example).not.toContain("NAS_CLIENT_ID");
  });

  it("uses project-local Postgres port 5434", () => {
    const example = readFileSync(resolve(".env.example"), "utf8");
    expect(example).toContain("localhost:5434/rankhackers");
  });

  it("documents APP_BASE_URL for QR funnel links", () => {
    const example = readFileSync(resolve(".env.example"), "utf8");
    expect(example).toContain('APP_BASE_URL="https://rankhackers.io"');
  });
});
