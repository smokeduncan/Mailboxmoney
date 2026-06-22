import { BrandLink } from "./BrandLink";

const productLinks = [
  { href: "#how", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#dashboard", label: "Dashboard" },
  { href: "#", label: "Integrations" },
];

const companyLinks = [
  { href: "#", label: "About" },
  { href: "#stories", label: "Stories" },
  { href: "#", label: "Pricing" },
  { href: "#", label: "Contact" },
];

const legalLinks = [
  { href: "#", label: "Privacy" },
  { href: "#", label: "Terms" },
  { href: "#", label: "Compliance" },
];

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <BrandLink accentClassName="" />
            <p>
              The AI lead engine that helps network marketers attract, close, and duplicate — without
              the burnout.
            </p>
          </div>
          <div>
            <h4>Product</h4>
            <ul>
              {productLinks.map((link) => (
                <li key={link.label}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4>Company</h4>
            <ul>
              {companyLinks.map((link) => (
                <li key={link.label}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4>Legal</h4>
            <ul>
              {legalLinks.map((link) => (
                <li key={link.label}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="foot-bot">
          <span>© 2026 Rankhackers.io · All rights reserved.</span>
          <span>
            Income results vary. Rankhackers.io is a marketing tool and does not guarantee earnings.
          </span>
        </div>
      </div>
    </footer>
  );
}
