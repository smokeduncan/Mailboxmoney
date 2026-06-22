import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConversionActions } from "@/components/funnel/ConversionActions";

afterEach(() => {
  vi.unstubAllGlobals();
});

function conversionResponse(type: string, message: string) {
  return new Response(
    JSON.stringify({
      id: `conversion-${type}`,
      type,
      sessionId: "session-1",
      sponsorId: "sponsor-1",
      amount: null,
      volume: null,
      createdAt: new Date().toISOString(),
      message,
      redirectUrl: null,
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    },
  );
}

describe("ConversionActions", () => {
  it("submits a CTA once while the request is in flight", async () => {
    let resolveFetch: (response: Response) => void = () => {};
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <ConversionActions
        sessionId="session-1"
        repSlug="benjamin-smokovich"
        suggestedConversion="purchase"
        visible
      />,
    );

    const button = screen.getByRole("button", { name: "Buy product" });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(button).toHaveTextContent("Saving…");

    resolveFetch(conversionResponse("purchase", "Purchase saved"));

    await expect(screen.findByRole("status")).resolves.toHaveTextContent("Purchase saved");
    expect(screen.getByRole("button", { name: "Saved" })).toBeDisabled();

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(request.body as string)).toMatchObject({
      sessionId: "session-1",
      repSlug: "benjamin-smokovich",
      type: "purchase",
    });
  });

  it("does not resubmit a CTA after it has already been saved", async () => {
    const fetchMock = vi.fn(async () => conversionResponse("lead", "Lead saved"));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <ConversionActions
        sessionId="session-1"
        repSlug="benjamin-smokovich"
        suggestedConversion="lead"
        visible
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Keep me updated" }));

    await screen.findByRole("status");
    await waitFor(() => expect(screen.getByRole("button", { name: "Saved" })).toBeDisabled());

    fireEvent.click(screen.getByRole("button", { name: "Saved" }));

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
