import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CampaignStudioPanel, formatCampaignGenerationError } from "@/components/dashboard/CampaignStudioPanel";
import { GENERATION_ASSET_TYPES } from "@/lib/campaign/generation";

const REP_SLUG = "benjamin-smokovich";

const GENERATED_ASSET = {
  id: "asset_generated_1",
  ownerUserId: "owner_1",
  repProfileId: "rep_1",
  funnelSlug: REP_SLUG,
  repDisplayName: "Benjamin Smokovich",
  title: "post draft v1",
  assetType: "post",
  content: "Draft grounded in approved sources only.",
  targetAudience: "warm leads",
  complianceStatus: "needs_review",
  createdBy: `rep:${REP_SLUG}`,
  updatedBy: `rep:${REP_SLUG}`,
  createdAt: "2026-06-17T00:00:00.000Z",
  updatedAt: "2026-06-17T00:00:00.000Z",
} as const;

describe("CampaignStudioPanel generation controls", () => {
  const fetchMock = vi.fn();
  let assetsAfterGenerate = false;

  beforeEach(() => {
    assetsAfterGenerate = false;
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/campaign/generate")) {
        assetsAfterGenerate = true;
        return new Response(
          JSON.stringify({
            assets: [GENERATED_ASSET],
            draftOnly: true,
            message: "Drafts saved for compliance review. Nothing was published, sent, or launched.",
          }),
          { status: 201 },
        );
      }

      if (url.includes("/api/campaign/assets")) {
        return new Response(
          JSON.stringify({ assets: assetsAfterGenerate ? [GENERATED_ASSET] : [] }),
          { status: 200 },
        );
      }

      return new Response(JSON.stringify({ error: "unexpected" }), { status: 500 });
    });

    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows generation controls for goal, tone, audience, asset type, and variant count", async () => {
    render(<CampaignStudioPanel repSlug={REP_SLUG} />);

    expect(screen.getByRole("heading", { name: /Generate compliant drafts/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Content goal/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Tone$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Generation audience/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Generation asset type/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Variant count/i)).toBeInTheDocument();

    const assetTypeSelect = screen.getByLabelText(/Generation asset type/i);
    for (const type of GENERATION_ASSET_TYPES) {
      expect(assetTypeSelect.querySelector(`option[value="${type}"]`)).toBeTruthy();
    }

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
  });

  it("states that generated drafts require review", () => {
    render(<CampaignStudioPanel repSlug={REP_SLUG} />);

    expect(screen.getByText(/Generated copy is saved with/i)).toBeInTheDocument();
    expect(screen.getByText(/Drafts require human review/i)).toBeInTheDocument();
  });

  it("does not expose send, publish, launch ad, or external platform actions", () => {
    render(<CampaignStudioPanel repSlug={REP_SLUG} />);

    const serialized = document.body.textContent?.toLowerCase() ?? "";
    expect(screen.queryByRole("button", { name: /send/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /publish/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /launch ad/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /post to/i })).not.toBeInTheDocument();
    expect(serialized).not.toContain("zapier");
    expect(serialized).not.toContain("facebook ads");
  });

  it("posts generation request to /api/campaign/generate with form values", async () => {
    render(<CampaignStudioPanel repSlug={REP_SLUG} />);

    fireEvent.change(screen.getByLabelText(/Content goal/i), {
      target: { value: "Introduce the product funnel to warm leads" },
    });
    fireEvent.change(screen.getByLabelText(/Tone/i), {
      target: { value: "friendly" },
    });
    fireEvent.change(screen.getByLabelText(/Generation audience/i), {
      target: { value: "warm leads" },
    });
    fireEvent.change(screen.getByLabelText(/Generation asset type/i), {
      target: { value: "email" },
    });
    fireEvent.change(screen.getByLabelText(/Variant count/i), {
      target: { value: "2" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Generate drafts/i }));

    await waitFor(() => {
      const generateCall = fetchMock.mock.calls.find(([url]) =>
        String(url).includes("/api/campaign/generate"),
      );
      expect(generateCall).toBeTruthy();
    });

    const generateCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes("/api/campaign/generate"),
    );
    expect(generateCall?.[1]).toMatchObject({ method: "POST" });

    const body = JSON.parse(String(generateCall?.[1]?.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      goal: "Introduce the product funnel to warm leads",
      tone: "friendly",
      audience: "warm leads",
      assetType: "email",
      variantCount: 2,
      funnelSlug: REP_SLUG,
    });
  });

  it("disables generate until a goal is provided", () => {
    render(<CampaignStudioPanel repSlug={REP_SLUG} />);

    const generateButton = screen.getByRole("button", { name: /Generate drafts/i });
    expect(generateButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Content goal/i), {
      target: { value: "Share approved product facts" },
    });

    expect(generateButton).not.toBeDisabled();
  });

  it("renders generated drafts in the asset list with needs_review status", async () => {
    render(<CampaignStudioPanel repSlug={REP_SLUG} />);

    fireEvent.change(screen.getByLabelText(/Content goal/i), {
      target: { value: "Share approved product facts" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Generate drafts/i }));

    await waitFor(() => {
      expect(screen.getByRole("cell", { name: "post draft v1" })).toBeInTheDocument();
    });

    const statusCell = screen.getByRole("cell", { name: "needs_review" });
    expect(statusCell).toHaveClass("dashboard-status-warn");
  });

  it("shows a safe blocked-claims error without creating drafts", async () => {
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/campaign/generate")) {
        return new Response(
          JSON.stringify({
            error: "Requested goal contains unsupported claims: income_guarantee",
            code: "unsafe_claim_request",
          }),
          { status: 400 },
        );
      }

      if (url.includes("/api/campaign/assets")) {
        return new Response(JSON.stringify({ assets: [] }), { status: 200 });
      }

      return new Response(JSON.stringify({ error: "unexpected" }), { status: 500 });
    });

    render(<CampaignStudioPanel repSlug={REP_SLUG} />);

    fireEvent.change(screen.getByLabelText(/Content goal/i), {
      target: { value: "guaranteed six-figure income tomorrow" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Generate drafts/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/unsupported claims/i);
    });

    expect(screen.queryByText("post draft v1")).not.toBeInTheDocument();
  });
});

describe("formatCampaignGenerationError", () => {
  it("returns blocked-claims guidance for unsafe_claim_request", () => {
    expect(
      formatCampaignGenerationError({
        code: "unsafe_claim_request",
        error: "Requested goal contains unsupported claims: income_guarantee",
      }),
    ).toContain("income_guarantee");
  });
});
