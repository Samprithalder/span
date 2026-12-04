"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { Globe, Mail, MessageSquare, Code } from "lucide-react";

const FOOTER_LINKS = {
  product: [
    { label: "Explore", href: "/explore" },
    { label: "Flights", href: "/search/flights" },
    { label: "Stays", href: "/search/stays" },
    { label: "Currency", href: "/tools/currency" },
    { label: "Research", href: "/research" },
  ],
  company: [
    { label: "About", href: "/about" },
    { label: "Blog", href: "/blog" },
    { label: "Careers", href: "/careers" },
    { label: "Press", href: "/press" },
    { label: "Contact", href: "/contact" },
  ],
  legal: [
    { label: "Privacy", href: "/privacy" },
    { label: "Terms", href: "/terms" },
    { label: "Cookie Policy", href: "/cookies" },
    { label: "Accessibility", href: "/accessibility" },
  ],
  resources: [
    { label: "Help Center", href: "/help" },
    { label: "API Docs", href: "/docs/api" },
    { label: "Status", href: "/status" },
    { label: "Community", href: "/community" },
  ],
};

const SOCIAL_LINKS = [
  { label: "Twitter", href: "https://twitter.com/span", icon: MessageSquare },
  { label: "GitHub", href: "https://github.com/span", icon: Code },
  { label: "Website", href: "https://span.app", icon: Globe },
  { label: "Email", href: "mailto:hello@span.app", icon: Mail },
];

export function Footer() {
  return (
    <footer className="bg-surface border-t border-border" role="contentinfo">
      <div className="container-content py-12 lg:py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8">
          {/* Brand */}
          <div className="col-span-2 lg:col-span-1">
            <Link href="/" className="flex items-center gap-2 mb-4" aria-label="Span - Home">
              <span className="font-display text-xl font-bold text-text">Span</span>
            </Link>
            <p className="text-sm text-text-muted mb-6 max-w-xs">
              The trip operating system that connects where you go, when you're there, and what matters in between.
            </p>
            <div className="flex gap-4">
              {SOCIAL_LINKS.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  className="text-text-muted hover:text-text transition-colors duration-fast"
                  aria-label={label}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {/* Product */}
          <nav aria-label="Product links">
            <h3 className="font-semibold text-text mb-4">Product</h3>
            <ul className="space-y-3">
              {FOOTER_LINKS.product.map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-sm text-text-muted hover:text-text transition-colors duration-fast"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Company */}
          <nav aria-label="Company links">
            <h3 className="font-semibold text-text mb-4">Company</h3>
            <ul className="space-y-3">
              {FOOTER_LINKS.company.map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-sm text-text-muted hover:text-text transition-colors duration-fast"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Legal */}
          <nav aria-label="Legal links">
            <h3 className="font-semibold text-text mb-4">Legal</h3>
            <ul className="space-y-3">
              {FOOTER_LINKS.legal.map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-sm text-text-muted hover:text-text transition-colors duration-fast"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Resources */}
          <nav aria-label="Resources links">
            <h3 className="font-semibold text-text mb-4">Resources</h3>
            <ul className="space-y-3">
              {FOOTER_LINKS.resources.map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-sm text-text-muted hover:text-text transition-colors duration-fast"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-12 pt-8 border-t border-border flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-text-muted">
            © 2026 Span. All rights reserved.
          </p>
          <p className="text-xs text-text-muted">
            Demo data only. Not a booking platform.
          </p>
        </div>
      </div>
    </footer>
  );
}