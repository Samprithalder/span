# Span — Agent Instructions

## Project Overview

**Span** is a cinematic trip operating system — a travel planning web application that helps users discover destinations, search flights/stays, convert currencies, research destinations, and build visual trip timelines.

**Stack**: Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + Radix UI + React Three Fiber + TanStack Query + Zod

**Architecture**: Modular, provider-agnostic with demo fixtures for M1. Real providers behind environment flags.

---

## Commands

```bash
# Development
pnpm dev                 # Start dev server (localhost:3000)
pnpm build               # Production build
pnpm start               # Run production server

# Quality
pnpm lint                # Biome lint
pnpm typecheck           # TypeScript check
pnpm test                # Vitest unit tests
pnpm test:ui             # Vitest UI
pnpm test:e2e            # Playwright e2e tests
pnpm test:e2e:ui         # Playwright UI

# CI (runs all)
pnpm ci                  # lint + typecheck + test + build
```

---

## Design System

### Colors (Dark Mode First)
```css
--color-base: #000000           /* Page background */
--color-surface: #0A0A0A        /* Cards, modals */
--color-surface-elevated: #111111
--color-border: #1A1A1A         /* Dividers */
--color-border-strong: #262626  /* Focus rings */
--color-text: #FAFAFA           /* Primary text */
--color-text-muted: #A3A3A3     /* Secondary (WCAG AA) */
--color-accent-warm: #D4A574    /* Primary CTAs, warmth */
--color-accent-cool: #00D4AA    /* Routes, active states */
--color-accent-deep: #6B4EFF    /* 3D glow, premium */
```

### Typography
- **Display**: Syne (variable 400-800) — headlines, route labels
- **UI**: Geist (variable 300-700) — all UI text, forms, data
- **Mono**: Geist Mono — currency, timestamps, coordinates

### Spacing & Radius
- Base unit: 4px (Tailwind default)
- Radius: sm(4px) md(8px) lg(12px) xl(16px) 2xl(24px)
- Container max: 1280px content, 1536px full-bleed

### Motion
- Durations: fast(150ms) normal(250ms) slow(400ms)
- Easing: `cubic-bezier(0.2, 0.6, 0.2, 1)`
- **Reduced motion**: All transitions → 0ms, 3D → static fallback

---

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (marketing)/        # Public pages
│   │   ├── page.tsx        # Home — cinematic hero + globe
│   │   ├── explore/        # Destination discovery
│   │   └── tools/currency/ # Currency converter
│   ├── (app)/              # Authenticated/app pages
│   │   ├── trips/
│   │   │   ├── new/        # Trip creation wizard
│   │   │   └── [id]/       # Trip OS — timeline, map, research
│   │   ├── search/
│   │   │   ├── flights/    # Flight search + results
│   │   │   └── stays/      # Stay search + results
│   │   └── research/       # Web research drawer
│   └── api/                # Server-only API routes
├── components/
│   ├── ui/                 # Radix-based primitives (Button, Input, Card, etc.)
│   ├── travel/             # Domain components (Globe, FlightCard, StayCard, etc.)
│   └── layout/             # Header, Footer
├── lib/
│   ├── providers/          # Provider adapters (Flight, Stay, Currency, Research, Geocode)
│   ├── demo/               # Deterministic fixtures (M1 complete)
│   ├── domain/             # Zod schemas + types (flight, stay, currency, trip, research, geocode)
│   └── utils/              # Helpers (cn, formatting, dates)
├── hooks/                  # React hooks (use-toast)
└── tests/                  # Unit + e2e tests
```

---

## Provider Adapter Pattern

All external data goes through typed adapters. Demo fixtures work without credentials.

```typescript
// lib/providers/factory.ts
export function getFlightProvider(): FlightProvider {
  const provider = process.env.FLIGHT_PROVIDER || 'demo';
  switch (provider) {
    case 'duffel': return new DuffelFlightProvider();
    case 'amadeus': return new AmadeusFlightProvider();
    default: return new DemoFlightProvider();
  }
}
```

**Current Providers**:
- Flights: Demo (12 deterministic offers)
- Stays: Demo (10 properties with rooms)
- Currency: Demo + Frankfurter.dev (ECB, free, no key)
- Research: Demo (curated content per destination)
- Geocode: Demo (major cities + airports)

**To add real provider**: Implement interface, add case in factory, set env var.

---

## Key Patterns

### Server Components First
- Pages are RSC by default
- Client components marked with `"use client"`
- API routes for server-only secrets

### Forms
- React Hook Form + Zod resolver
- Server validation on submit
- Optimistic updates with TanStack Query

### 3D Components
- React Three Fiber + Drei
- Always provide static SVG/CSS fallback
- Code-split with `dynamic()` import
- Respect `prefers-reduced-motion`

### State Management
- TanStack Query for server state
- localStorage for draft trips (M1)
- No global client state library

---

## Quality Gates (M1)

```bash
pnpm lint        # Biome strict, zero warnings
pnpm typecheck   # tsc --noEmit passes
pnpm test        # Vitest >80% coverage on lib/domain
pnpm build       # Next.js production build succeeds
pnpm test:e2e    # Playwright smoke + mobile
```

### Accessibility
- Semantic HTML, ARIA where needed
- Focus visible, keyboard navigable
- WCAG AA contrast (verified in palette)
- Reduced motion support
- Screen reader friendly status messages

### Performance
- LCP < 2.5s (globe lazy-loaded)
- CLS < 0.1 (reserved space for 3D)
- 3D code-split, dynamic import
- Images optimized with next/image

### Security
- No secrets in client bundles
- API keys only in server env
- Input validation with Zod
- Rate limiting on API routes

---

## Common Tasks

### Add a new page
1. Create `src/app/(segment)/page.tsx`
2. Add to navigation in `Header.tsx` if needed
3. Follow RSC pattern, extract client parts

### Add a new provider
1. Define interface in `lib/domain/<domain>.ts`
2. Add demo fixture in `lib/demo/<domain>.ts`
3. Implement real adapter (optional)
4. Register in `lib/providers/factory.ts`
5. Add env var to `.env.example`

### Add a UI component
1. Create in `components/ui/` using Radix primitives
2. Follow existing patterns (cn, variants, accessibility)
3. Export from component file

### Debug a failing test
```bash
pnpm test -- --reporter=verbose <test-file>
pnpm test:e2e -- --headed --debug
```

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `FLIGHT_PROVIDER` | No | `demo` \| `duffel` \| `amadeus` |
| `STAY_PROVIDER` | No | `demo` \| `booking` \| `expedia` |
| `CURRENCY_PROVIDER` | No | `demo` \| `frankfurter` |
| `RESEARCH_PROVIDER` | No | `demo` \| `serpapi` |
| `GEOCODE_PROVIDER` | No | `demo` \| `maplibre` |

---

## Git Workflow

```bash
# Feature branch
git checkout -b feat/<short-description>

# Commit with conventional messages
git commit -m "feat: add flight comparison drawer"
git commit -m "fix: currency converter swap button"
git commit -m "refactor: extract trip timeline component"

# Push and create PR
git push origin feat/<short-description>
```

---

## Troubleshooting

**Build fails with "Module not found"**
- Check import aliases in `tsconfig.json` (`@/*` → `./src/*`)
- Verify file exists and exports correctly

**3D not rendering**
- Check `prefers-reduced-motion` in browser
- Verify WebGL support: `chrome://gpu`
- Fallback should show automatically

**API route returns 500**
- Check server logs in terminal
- Verify env vars in `.env.local`
- Check provider factory for correct implementation

**Tests flaky**
- Run in headed mode: `pnpm test:e2e -- --headed`
- Check for async timing issues
- Increase timeouts if needed

---

## Resources

- [Next.js 15 Docs](https://nextjs.org/docs) — App Router, RSC, Server Actions
- [Tailwind CSS v4](https://tailwindcss.com/docs) — CSS-first configuration
- [Radix UI](https://www.radix-ui.com/primitives) — Headless accessible primitives
- [React Three Fiber](https://r3f.docs.pmnd.rs/) — React renderer for Three.js
- [TanStack Query](https://tanstack.com/query/latest) — Server state management
- [Zod](https://zod.dev/) — TypeScript-first validation
- [Biome](https://biomejs.dev/) — Lint + format
- [Vitest](https://vitest.dev/) — Unit testing
- [Playwright](https://playwright.dev/) — E2E testing

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
