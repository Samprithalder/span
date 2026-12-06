"use client";

import { Coins, Globe, Hotel, MapPin, Menu, Plane, Search, User, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { SignInButton, SignUpButton, UserButton, Show } from "@clerk/nextjs";

const NAV_ITEMS = [
  { href: "/explore", label: "Explore", icon: Globe },
  { href: "/search/flights", label: "Flights", icon: Plane },
  { href: "/search/stays", label: "Stays", icon: Hotel },
  { href: "/tools/currency", label: "Currency", icon: Coins },
  { href: "/research", label: "Research", icon: Search },
];

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="fixed top-0 left-0 right-0 z-[300] bg-base/95 backdrop-blur-lg border-b border-border">
      <nav className="container-content" aria-label="Main navigation">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2" aria-label="Span - Home">
            <span className="font-display text-xl font-bold text-text">Span</span>
            <span className="hidden sm:inline-block w-px h-6 bg-border mx-2" />
            <span className="hidden md:inline text-xs text-text-muted tracking-wider uppercase">
              Trip OS
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-text-muted hover:text-text hover:bg-surface-elevated transition-colors duration-fast"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </Link>
            ))}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <Link href="/trips/new">
              <Button size="sm" variant="primary">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">New Trip</span>
              </Button>
            </Link>

            {/* Auth Controls */}
            <div className="flex items-center gap-2">
              <Show when="signed-out">
                <SignInButton mode="modal">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <Button size="sm" variant="primary">
                    <User className="h-4 w-4 mr-1" aria-hidden="true" />
                    <span className="hidden sm:inline">Sign Up</span>
                  </Button>
                </SignUpButton>
              </Show>
              <Show when="signed-in">
                <UserButton />
              </Show>
            </div>

            <Link href="/trips/new">
              <Button size="sm" variant="primary">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">New Trip</span>
              </Button>
            </Link>

            {/* Mobile menu button */}
            <button
              className="md:hidden p-2 rounded-lg text-text-muted hover:text-text hover:bg-surface-elevated"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-menu"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div
            id="mobile-menu"
            className="md:hidden py-4 border-t border-border animate-slide-down"
            role="navigation"
            aria-label="Mobile navigation"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium text-text-muted hover:text-text hover:bg-surface-elevated"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {label}
                </Link>
              ))}
              <Link
                href="/trips/new"
                className="mt-2 flex items-center justify-center gap-2 px-3 py-3 rounded-lg text-base font-medium"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Button className="w-full" variant="primary">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  New Trip
                </Button>
              </Link>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}