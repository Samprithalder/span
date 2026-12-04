# Span — M1 Design Specification

**Status**: Awaiting User Review  
**Date**: 2026-12-04  
**Milestone**: M1 — Vertical Slice (Discovery → Search → Trip Assembly)

---

## 1. Product Identity

**Name**: **Span**  
**Tagline**: *The trip operating system that connects where you go, when you're there, and what matters in between.*

**Positioning**: A calm, cinematic "trip operating system" that turns scattered travel research into an actionable visual route. Not a booking marketplace — a planning tool that respects the research phase.

---

## 2. Visual System

### Palette (Dark Mode First, Rich Colors)

| Token | Value | Role |
|-------|-------|------|
| `--color-base` | `#000000` | Page background |
| `--color-surface` | `#0A0A0A` | Cards, modals, drawers |
| `--color-surface-elevated` | `#111111` | Popovers, tooltips |
| `--color-border` | `#1A1A1A` | Dividers, input borders |
| `--color-border-strong` | `#262626` | Focus rings, active borders |
| `--color-text` | `#FAFAFA` | Primary text |
| `--color-text-muted` | `#737373` | Secondary, timestamps |
| `--color-accent-warm` | `#D4A574` | Primary CTAs, metallic warmth |
| `--color-accent-cool` | `#00D4AA` | Route lines, active states |
| `--color-accent-deep` | `#6B4EFF` | 3D glow, premium moments |
| `--color-success` | `#10B981` | Saved, confirmed |
| `--color-warning` | `#F59E0B` | Stale data, attention |
| `--color-error` | `#EF4444` | Errors, destructive |

### Typography

| Role | Font | Weights | Scale |
|------|------|---------|-------|
| Display | **Syne** | 400-800 | `text-4xl` → `text-8xl` (clamp) |
| UI | **Geist** | 300-700 | `text-xs` → `text-2xl` |
| Mono | **Geist Mono** | 400-600 | Data, timestamps, coordinates |

### Spacing & Radius

- Base: 4px (Tailwind default)
- Radius scale: `sm` 4px, `md` 8px, `lg` 12px, `xl` 16px, `2xl` 24px
- Container: `max-w-7xl` (1280px) content, `max-w-[1536px]` full-bleed

### Motion

| Token | Value |
|-------|-------|
| `--duration-fast` | 150ms |
| `--duration-normal` | 250ms |
| `--duration-slow` | 400ms |
| `--easing-expressive` | `cubic-bezier(0.2, 0.6, 0.2, 1)` |

**Reduced Motion**: All transitions → 0ms, 3D animations → static SVG/CSS fallback

### 3D Components (Rich)

| Route | Component | Library | Fallback |
|-------|-----------|---------|----------|
| `/` | Interactive Globe | R3F + Drei `Globe` | Static SVG + CSS arcs |
| `/explore` | Depth Carousel | R3F + custom | Horizontal scroll + CSS 3D |
| `/trips/[id]` | Route Visualization | R3F + Drei `Line` | SVG path + stroke animation |

---

## 3. Technical Architecture

### Stack

```
Next.js 15 (App Router, TypeScript, React 19)
├── Tailwind CSS v4 (CSS variables for theming)
├── Radix UI Primitives (headless, accessible)
├── React Three Fiber + Drei (3D)
├── TanStack Query v5 (client cache)
├── React Hook Form + Zod (forms, validation)
├── Lucide React (icons)
├── MapLibre GL JS (maps)
├── Motion (animations)
├── Biome (lint + format)
├── Vitest + Testing Library (unit/component)
└── Playwright (e2e)
```

### Project Structure

```
app/
├── (marketing)/
│   ├── page.tsx                 # / — cinematic home
│   ├── explore/
│   │   └── page.tsx             # /explore — destination discovery
│   └── tools/
│       └── currency/
│           └── page.tsx         # /tools/currency — converter
├── (app)/
│   ├── trips/
│   │   ├── new/
│   │   │   └── page.tsx         # /trips/new — creation wizard
│   │   └── [id]/
│   │       └── page.tsx         # /trips/[id] — trip OS
│   ├── search/
│   │   ├── flights/
│   │   │   └── page.tsx         # /search/flights
│   │   └── stays/
│   │       └── page.tsx         # /search/stays
│   └── research/
│       └── page.tsx             # /research — web research drawer
├── api/
│   ├── flights/search/route.ts
│   ├── stays/search/route.ts
│   ├── currency/convert/route.ts
│   ├── research/search/route.ts
│   └── geocode/route.ts
components/
├── ui/                          # Primitives (Button, Input, Card, etc.)
├── travel/                      # Domain components
│   ├── Globe.tsx
│   ├── DestinationCard.tsx
│   ├── FlightCard.tsx
│   ├── StayCard.tsx
│   ├── RouteVisualization.tsx
│   ├── CurrencyConverter.tsx
│   ├── ResearchDrawer.tsx
│   └── TripTimeline.tsx
└── layout/                      # Header, Footer, Navigation
lib/
├── providers/                   # Provider adapters
│   ├── flight/
│   ├── stay/
│   ├── currency/
│   ├── research/
│   └── geocode/
├── domain/                      # Types, validation, business logic
│   ├── flight.ts
│   ├── stay.ts
│   ├── currency.ts
│   ├── trip.ts
│   └── research.ts
├── demo/                        # Deterministic fixtures
│   ├── flights.ts
│   ├── stays.ts
│   ├── currency.ts
│   ├── research.ts
│   └── geocode.ts
└── utils/                       # Helpers (date, formatting, etc.)
tests/
├── unit/
├── component/
└── e2e/
docs/
├── product/
├── providers/
├── research/
└── qa/
```

---

## 4. Provider Adapter Strategy

### Demo Fixtures (M1 Complete — Zero External Deps)

All providers implement a common interface. Demo fixtures return deterministic, realistic data.

```typescript
// lib/providers/flight/types.ts
export interface FlightProvider {
  search(params: FlightSearchParams): Promise<FlightSearchResult>;
  getById(id: string): Promise<FlightOffer | null>;
}

export interface FlightSearchParams {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  passengers: number;
  cabin: 'economy' | 'premium' | 'business' | 'first';
}

export interface FlightOffer {
  id: string;
  segments: FlightSegment[];
  price: { amount: number; currency: string };
  baggage: BaggageInfo;
  deepLink: string;
  freshness: string;
  source: 'demo' | 'duffel' | 'amadeus';
  isDemo: boolean;  // UI flag
}
```

### Real Provider Integration (Behind Flags)

| Domain | Provider | Env Flag | Status |
|--------|----------|----------|--------|
| Currency | Frankfurter.dev (ECB) | `CURRENCY_PROVIDER=frankfurter` | ✅ M1 — free, no key |
| Web Search | SerpApi / DuckDuckGo | `RESEARCH_PROVIDER=serpapi` | 🔄 Evaluate — needs key |
| Flights | Duffel / Amadeus | `FLIGHT_PROVIDER=duffel` | ⏳ Post-M1 — needs approval |
| Stays | Booking.com Affiliate | `STAY_PROVIDER=booking` | ⏳ Post-M1 — needs approval |
| Maps | MapLibre + OSM | — | ✅ No key required |

**Adapter Factory Pattern**:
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

---

## 5. Page Specifications (M1)

### `/` — Cinematic Home

**Purpose**: Destination inspiration + quick trip entry

**Components**:
- Full-bleed hero with interactive globe (R3F)
- Compact trip creation: destination input + date picker + "Start planning"
- Recent trips carousel (if authenticated)
- Editorial destination highlights (3-4 curated)

**States**:
- Empty: Globe + prompt to search
- Loading: Globe loads progressively, hero content streams
- Error: Globe falls back to static SVG, toast notification

### `/explore` — Destination Discovery

**Purpose**: Search/browse destinations with visual depth

**Components**:
- Search bar with filters (region, climate, vibe, budget)
- Depth carousel (R3F) of destination cards — 3D stack, keyboard navigable
- List view toggle (accessible alternative)
- Save-to-trip button on each card

**States**:
- Empty: Illustrated empty state + search suggestions
- Loading: Skeleton cards in carousel formation
- Error: Inline error + retry, fallback to list view

### `/search/flights` — Flight Search

**Purpose**: Compare flight options, save to trip

**Components**:
- Validated search form (origin/destination autocomplete, dates, passengers, cabin)
- Results grid: airline, times, duration, stops, price, baggage
- Compare mode: select 2-3, side-by-side drawer
- Save to trip: associates with trip ID or creates draft

**States**:
- Empty form: Placeholder airports, date defaults to +30 days
- Loading: Progressive — cache first, then fresh
- No results: Illustrated + "expand search" suggestions
- Error: Provider-specific message, demo fallback notice

### `/search/stays` — Stay Search

**Purpose**: Compare accommodations, save to trip

**Components**:
- Search form: destination, dates, guests, rooms
- Map/List toggle (MapLibre GL)
- Filters: price, type, amenities, rating, cancellation
- Property cards: photos, price/night, total, rating, save button

**States**: Same as flights

### `/tools/currency` — Currency Converter

**Purpose**: Quick conversion with context

**Components**:
- Amount input (mono font, auto-format)
- From/To currency selectors (searchable, flag icons)
- Swap button, inverse rate display
- Rate timestamp + provider badge (ECB / Demo)
- History: recent conversions (localStorage)

**States**:
- Loading: Skeleton inputs, stale rate warning if >24h
- Error: Fallback to demo rates, clear notice

### `/research` — Web Research Drawer

**Purpose**: Search web, save findings to trip

**Components**:
- Search input (destination + query suggestions)
- Source cards: title, domain, snippet, date, "Save" action
- Filter by type: articles, guides, forums, videos, official
- Saved research panel (slide-over) with trip association

**States**:
- Empty: Search prompt + popular queries
- Loading: Streaming results as they arrive
- Error: Provider notice, demo fixtures shown

### `/trips/new` — Trip Creation Wizard

**Purpose**: Guided trip setup

**Steps**:
1. Basics: title, dates, travelers
2. Destinations: add from explore/search, reorder
3. Transport: link saved flights (or add manually)
4. Stays: link saved properties (or add manually)
5. Review: summary, create trip

**States**:
- Draft: Auto-save to localStorage, resume on return
- Validation: Inline errors, cannot proceed without required

### `/trips/[id]` — Trip OS (Core)

**Purpose**: Single view of entire trip

**Layout**:
- **Route Header**: 3D route visualization (R3F) — animated path connecting destinations
- **Timeline**: Day-by-day vertical timeline
  - Transport cards (flight/train/transfer)
  - Stay cards (check-in/out, address, confirmation)
  - Research notes (pinned to days)
  - Free-form notes
- **Currency Context**: Sticky conversion for trip currency
- **Map/Route**: MapLibre view toggle
- **Actions**: Share (read-only), Export (PDF/ICS), Duplicate

**States**:
- Empty day: "Add transport, stay, or note" drop zone
- Stale data: Warning badge on prices ("Updated 3 days ago")
- Offline: Local edits queue, sync on reconnect

---

## 6. State Coverage Matrix

Every interactive screen handles:

| State | Visual Treatment |
|-------|-----------------|
| **Empty (first visit)** | Illustrative empty state, clear CTA, no data shame |
| **Empty (no results)** | Illustrated, actionable suggestions, expand filters |
| **Loading (initial)** | Skeleton matching final layout, progressive enhancement |
| **Loading (refresh)** | Subtle spinner, maintain scroll/selection |
| **Error (network)** | Inline banner, retry button, demo fallback notice |
| **Error (validation)** | Field-level messages, focus management |
| **Error (provider)** | Specific message, graceful degradation to demo |
| **Partial/Stale** | Warning badge, "refresh" action, timestamp visible |
| **Success** | Populated, interactive, save/share actions enabled |

---

## 7. Accessibility Requirements

- **Keyboard**: All interactive elements reachable, logical tab order, focus visible
- **Screen Readers**: Semantic HTML, ARIA labels where needed, live regions for status
- **Contrast**: WCAG AA minimum (4.5:1 text, 3:1 UI), verified in palette
- **Reduced Motion**: `prefers-reduced-motion` disables 3D animation, transitions → 0ms
- **Touch Targets**: Minimum 44×44px, adequate spacing
- **Zoom**: Functional at 200% browser zoom, no horizontal scroll

---

## 8. Performance Budgets

| Metric | Target |
|--------|--------|
| LCP | < 2.5s (globes lazy-loaded, hero image optimized) |
| CLS | < 0.1 (reserved space for 3D, fonts preloaded) |
| TBT | < 200ms (code-split 3D, defer non-critical) |
| Bundle (gz) | < 150KB initial JS (3D chunks lazy) |
| 3D Load | < 1.5s on 3G (progressive, fallback immediate) |

---

## 9. Quality Gates (M1 Definition of Done)

- [ ] `pnpm lint` — Biome strict, zero warnings
- [ ] `pnpm typecheck` — `tsc --noEmit` passes
- [ ] `pnpm test` — Vitest >80% coverage on `lib/domain`, `lib/providers`
- [ ] `pnpm build` — Next.js production build succeeds
- [ ] Playwright Smoke — Desktop: home → explore → flights → stays → currency → trip create → trip view
- [ ] Playwright Mobile — 375px viewport, same flow
- [ ] A11y — `axe-core` zero violations, manual keyboard audit
- [ ] Performance — Lighthouse CI budgets met
- [ ] Security — No secrets in bundle (`grep -r "sk_\|pk_\|api_" . --include="*.js" --include="*.ts"`)
- [ ] Visual — Screenshots at 1440px, 768px, 375px match art direction

---

## 10. Open Decisions / Risks

| Item | Status | Resolution Target |
|------|--------|-------------------|
| Real currency provider (Frankfurter) | Selected | Implement in M1 |
| Web search provider | Evaluating | Decide before `/research` implementation |
| Authentication | Deferred | Post-M1 — localStorage draft trips for M1 |
| Map tiles hosting | OSM default | Self-host if scale demands |
| 3D bundle size | Monitoring | Code-split, dynamic import, monitor |
| SEO for trip pages | Public share only | `robots.txt` disallow `/trips/` except share token |

---

## 11. Next Steps

Upon approval:
1. Invoke `writing-plans` skill to create implementation plan
2. Scaffold Next.js project with configured tooling
3. Implement design tokens, theme provider, global CSS
4. Build UI primitives (`components/ui/`)
5. Implement provider interfaces + demo fixtures
6. Build pages in priority order: `/` → `/explore` → `/search/flights` → `/search/stays` → `/tools/currency` → `/research` → `/trips/new` → `/trips/[id]`
7. Add 3D components with fallbacks
8. Write tests, run quality gates
9. Document in `docs/qa/milestone-1.md`