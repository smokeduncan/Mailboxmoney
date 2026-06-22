import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

function dashboardAccessToken(): string {
  if (process.env.DASHBOARD_ACCESS_TOKEN?.trim()) {
    return process.env.DASHBOARD_ACCESS_TOKEN.trim();
  }

  for (const envFile of [".env.local", ".env"]) {
    try {
      const envText = readFileSync(envFile, "utf8");
      const token = envText.match(/^DASHBOARD_ACCESS_TOKEN=(.*)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, "") ?? "";
      if (token) return token;
    } catch {
    }
  }

  return "";
}

test.describe("Rankhackers.io marketing site", () => {
  test("home page loads hero, nav, and footer", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(/Rankhackers\.io/i);
    await expect(page.getByRole("heading", { name: /Stop chasing prospects/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Rankhackers/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "How it works" }).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /One system\. Every play\./i })).toBeVisible();
    await expect(page.getByText(/Income results vary/i)).toBeVisible();
    await expect(page.locator(".qr-scan-line")).toBeAttached();
    await expect(page.locator(".menu-track")).toBeVisible();
  });

  test("funnel chat shows conversion actions after reply", async ({ page }) => {
    await page.goto("/r/benjamin-smokovich");

    const input = page.getByPlaceholder("Type a message…");
    await expect(input).toBeEnabled({ timeout: 10_000 });

    await input.fill("How much does the product cost?");
    await page.getByRole("button", { name: "Send" }).click();

    await expect(page.getByRole("button", { name: "Buy product" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: "Join business" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Book a call" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Keep me updated" })).toBeVisible();
  });

  test("funnel conversion CTAs submit once and show feedback", async ({ page }) => {
    const conversionCounts: Record<string, number> = {};

    await page.route("**/api/conversions", async (route) => {
      const body = route.request().postDataJSON() as { type: string; sessionId: string; repSlug: string };
      conversionCounts[body.type] = (conversionCounts[body.type] ?? 0) + 1;

      if (body.type === "lead") {
        await page.waitForTimeout(250);
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: `conversion-${body.type}`,
          type: body.type,
          sessionId: body.sessionId,
          sponsorId: body.repSlug,
          amount: null,
          volume: null,
          createdAt: new Date().toISOString(),
          message: `Saved ${body.type}`,
          redirectUrl: null,
        }),
      });
    });

    await page.goto("/r/benjamin-smokovich");

    const input = page.getByPlaceholder("Type a message…");
    await expect(input).toBeEnabled({ timeout: 10_000 });

    await input.fill("I am interested in the business side and product.");
    await page.getByRole("button", { name: "Send" }).click();

    await expect(page.getByRole("button", { name: "Buy product" })).toBeVisible({
      timeout: 10_000,
    });

    await page.getByRole("button", { name: "Buy product" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved purchase");

    await page.getByRole("button", { name: "Join business" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved signup");

    await page.getByRole("button", { name: "Book a call" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved book_call");

    const leadButton = page.getByRole("button", { name: "Keep me updated" });
    await leadButton.evaluate((element) => {
      const button = element as HTMLButtonElement;
      button.click();
      button.click();
    });
    await expect(page.getByRole("status")).toHaveText("Saved lead");

    expect(conversionCounts).toEqual({
      purchase: 1,
      signup: 1,
      book_call: 1,
      lead: 1,
    });
  });

  test("funnel chat sends a message and shows assistant reply", async ({ page }) => {
    await page.goto("/r/benjamin-smokovich");

    const input = page.getByPlaceholder("Type a message…");
    await expect(input).toBeEnabled({ timeout: 10_000 });

    await input.fill("I want to join and build a team");
    await page.getByRole("button", { name: "Send" }).click();

    await expect(page.getByText("I want to join and build a team")).toBeVisible();
    await expect(page.getByText("Choose your next step")).toBeVisible({ timeout: 15_000 });
  });

  test("funnel page loads for default sponsor slug", async ({ page }) => {
    await page.goto("/r/benjamin-smokovich");

    await expect(page.getByRole("heading", { name: /Meet Benjamin Smokovich's Rank Assistant/i })).toBeVisible();
    await expect(page.locator(".funnel-phone .phone-top .t")).toHaveText("Rank Assistant");
    await expect(page.getByRole("img", { name: /QR code for Benjamin Smokovich/i })).toBeVisible();
    await expect(page.getByText(/Powered by Rankhackers\.io/i)).toBeVisible();
  });

  test("unknown funnel slug shows not-found state", async ({ page }) => {
    await page.goto("/r/unknown-rep-slug-xyz");

    await expect(page.getByRole("heading", { name: /This rep link isn't active yet/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Open default funnel/i })).toBeVisible();
  });

  test("qr api returns png for default sponsor slug", async ({ request }) => {
    const response = await request.get("/api/qr/benjamin-smokovich");

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");

    const body = await response.body();
    expect(body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      true,
    );
  });

  test("internal knowledge page uploads and deletes a markdown doc", async ({ page }) => {
    const filename = `playwright-validation-${Date.now()}.md`;
    const title = filename.replace(".md", "");

    await page.goto("/internal/knowledge");
    await expect(page).toHaveTitle(/Knowledge Upload/i);
    await expect(page.getByRole("heading", { name: "Knowledge Upload" })).toBeVisible();

    await page.getByLabel("File (.txt or .md)").setInputFiles({
      name: filename,
      mimeType: "text/markdown",
      buffer: Buffer.from("Approved FAQ test content.\r\nNo guaranteed income. Results vary.\0"),
    });
    await page.getByRole("button", { name: "Save & index for RAG" }).click();

    await expect(
      page.getByText(/saved and indexed|Knowledge doc saved, but retrieval indexing is not available yet/i),
    ).toBeVisible();
    const card = page.locator(".knowledge-card").filter({ hasText: title });
    await expect(card.locator(".knowledge-card-title")).toHaveText(title);
    await card.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Knowledge doc deleted.")).toBeVisible();
    await expect(card).toHaveCount(0);
  });

  test("mobile nav opens on small viewport", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    const menuButton = page.getByRole("button", { name: /menu/i });
    await expect(menuButton).toBeVisible();
    await menuButton.click();
    await expect(page.locator(".mobile-nav.open")).toBeVisible();
    await expect(page.locator(".mobile-nav.open").getByRole("link", { name: "Stories" })).toBeVisible();
  });

  test("dashboard login form opens the master dashboard", async ({ page }) => {
    const token = dashboardAccessToken();

    await page.goto("/login?next=/dashboard");
    if (token) {
      await page.getByLabel("Access token").fill(token);
    }
    await page.getByRole("button", { name: "Open dashboard" }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Benjamin Smokovich" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Campaign Studio" })).toBeVisible();
  });
});
