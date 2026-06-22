"use client";

import { useNavScrolled } from "@/hooks/useNavScrolled";
import { useState } from "react";
import { BrandLink } from "./BrandLink";

const links = [
  { href: "#how", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#dashboard", label: "Dashboard" },
  { href: "#stories", label: "Stories" },
];

export function Nav() {
  const scrolled = useNavScrolled();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav className={`site-nav${scrolled ? " scrolled" : ""}`} aria-label="Main">
      <div className="wrap nav-in">
        <BrandLink />
        <div className="nav-links">
          {links.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </div>
        <div className="nav-cta">
          <a href="#" className="btn btn-ghost">
            Log in
          </a>
          <a href="#cta" className="btn btn-primary">
            Start free
          </a>
        </div>
        <button
          type="button"
          className="menu-btn"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((open) => !open)}
        >
          <svg width="26" height="26" stroke="#EAF1F8" fill="none" strokeWidth="2">
            {mobileOpen ? (
              <path d="M6 6l14 14M20 6L6 20" />
            ) : (
              <path d="M3 7h20M3 13h20M3 19h20" />
            )}
          </svg>
        </button>
      </div>
      <div className={`mobile-nav${mobileOpen ? " open" : ""}`}>
        {links.map((link) => (
          <a key={link.href} href={link.href} onClick={() => setMobileOpen(false)}>
            {link.label}
          </a>
        ))}
        <a href="#" className="btn btn-ghost" style={{ marginTop: 12 }} onClick={() => setMobileOpen(false)}>
          Log in
        </a>
        <a href="#cta" className="btn btn-primary" style={{ marginTop: 8 }} onClick={() => setMobileOpen(false)}>
          Start free
        </a>
      </div>
    </nav>
  );
}
