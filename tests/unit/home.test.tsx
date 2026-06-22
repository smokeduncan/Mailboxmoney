import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "@/app/page";
import { Hero } from "@/components/marketing/Hero";
import { Nav } from "@/components/marketing/Nav";

describe("Home page", () => {
  it("renders the marketing hero and brand", () => {
    render(<Home />);

    expect(screen.getAllByRole("link", { name: /Rankhackers/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: /Stop chasing prospects/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Get your AI funnel/i })).toBeInTheDocument();
  });
});

describe("Nav", () => {
  it("renders primary navigation links", () => {
    render(<Nav />);

    expect(screen.getAllByRole("link", { name: "How it works" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Features" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Start free" }).length).toBeGreaterThan(0);
  });
});

describe("Hero", () => {
  it("renders rotating headline and trust metrics", () => {
    const { container } = render(<Hero />);
    const hero = within(container);

    expect(hero.getByText(/AI lead engine for network marketers/i)).toBeInTheDocument();
    expect(hero.getByText(/AI that never sleeps/i)).toBeInTheDocument();
    expect(hero.getByText(/Rank Assistant/i)).toBeInTheDocument();
  });
});
