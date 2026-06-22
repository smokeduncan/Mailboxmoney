import { describe, expect, it } from "vitest";
import { NasConnector } from "@/lib/integrations/nas-connector";

describe("NasConnector", () => {
  it("identifies itself as the optional Nas provider", () => {
    const connector = new NasConnector({ persist: false });

    expect(connector.provider).toBe("nas");
  });
});
