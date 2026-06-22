import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FunnelLanding } from "@/components/funnel/FunnelLanding";
import { ChatWindow } from "@/components/funnel/ChatWindow";
import { MessageBubble } from "@/components/funnel/MessageBubble";
import type { RepProfileView } from "@/lib/rep";

const benjaminRep: RepProfileView = {
  id: "rep-1",
  slug: "benjamin-smokovich",
  displayName: "Benjamin Smokovich",
  story: "Default sponsor for Rankhackers.io v1 attribution.",
  qrCodeUrl: null,
  userId: "user-1",
  userName: "Benjamin Smokovich",
  userEmail: "benjamin@rankhackers.io",
  sponsor: null,
  downlineCount: 4,
};

describe("FunnelLanding", () => {
  it("renders rep branding, chat shell, and QR share card", () => {
    render(<FunnelLanding rep={benjaminRep} />);

    expect(screen.getByRole("link", { name: /Rankhackers/i })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Meet Benjamin Smokovich's Rank Assistant/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(benjaminRep.story!)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /QR code for Benjamin Smokovich/i })).toHaveAttribute(
      "src",
      "/api/qr/benjamin-smokovich",
    );
    expect(screen.getByText("https://rankhackers.io/r/benjamin-smokovich")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Copy link/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Download QR/i })).toHaveAttribute(
      "href",
      "/api/qr/benjamin-smokovich",
    );
    expect(screen.getByText(/Powered by Rankhackers\.io/i)).toBeInTheDocument();
  });
});

describe("MessageBubble", () => {
  it("renders assistant and user styles", () => {
    const { rerender } = render(<MessageBubble role="assistant" content="Hello from AI" />);
    expect(screen.getByText("AI")).toBeInTheDocument();
    expect(screen.getByText("Hello from AI")).toHaveClass("bub", "ai");

    rerender(<MessageBubble role="user" content="Hello from prospect" />);
    expect(screen.getByText("Hello from prospect")).toHaveClass("bub", "me");
  });
});

describe("ChatWindow", () => {
  it("loads session and sends a prospect message", async () => {
    const streamSession = {
      sessionId: "session-1",
      repSlug: "sofia-r",
      intent: "business",
      suggestedConversion: "signup",
      messages: [
        {
          id: "m1",
          role: "assistant",
          content: "Hey there — I'm Sofia R.'s AI assistant.",
          createdAt: new Date().toISOString(),
        },
        {
          id: "m2",
          role: "user",
          content: "I want to join",
          createdAt: new Date().toISOString(),
        },
        {
          id: "m3",
          role: "assistant",
          content: "Results vary and there's no guarantee of income.",
          createdAt: new Date().toISOString(),
        },
      ],
    };

    const streamBody = new ReadableStream({
      start(controller) {
        const encoder = new TextEncoder();
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "token", value: "Results vary and there's no guarantee of income." })}\n\n`,
          ),
        );
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "complete", session: streamSession, mode: "grounded" })}\n\n`,
          ),
        );
        controller.close();
      },
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sessionId: "session-1",
          repSlug: "sofia-r",
          intent: null,
          suggestedConversion: null,
          messages: [
            {
              id: "m1",
              role: "assistant",
              content: "Hey there — I'm Sofia R.'s AI assistant.",
              createdAt: new Date().toISOString(),
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        body: streamBody,
      });

    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("sessionStorage", {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    });

    render(<ChatWindow repSlug="sofia-r" repDisplayName="Sofia R." />);

    await waitFor(() => {
      expect(screen.getByText(/Sofia R\.'s AI assistant/i)).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText("Type a message…");
    fireEvent.change(input, { target: { value: "I want to join" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(screen.getByText(/Results vary and there's no guarantee of income/i)).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });
});
