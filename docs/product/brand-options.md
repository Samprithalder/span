# Brand Options — Span

## Chosen Name: **Span**

**Positioning:** *The trip operating system that connects where you go, when you're there, and what matters in between.*

### Why Span

| Dimension | Rationale |
|-----------|-----------|
| **Meaning** | Distance, duration, connection, bridge — all core to travel planning |
| **Minimalism** | 4 letters, 1 syllable, works as noun ("the span of your trip") and verb ("span the dates") |
| **Ownability** | Short, distinctive, not a generic travel compound (no "trip", "travel", "wander", "go") |
| **Visual potential** | Horizontal line, route arc, timeline — natural UI metaphors |
| **Tone** | Precise but not cold; technical but not utilitarian |

### Rejected Alternatives

| Name | Reason |
|------|--------|
| Via | Too common as preposition; hard to own in search |
| Drift | Too passive; implies lack of planning |
| Trace | Slightly forensic; "trace route" is network diagnostics |
| Roam | Saturated in travel branding (Roam Research, Roma, etc.) |

---

## Visual Direction: **Dark Mode First, Rich Colors**

### Palette

| Role | Value | Usage |
|------|-------|-------|
| **Base** | `#000000` true black | Page background, card surfaces |
| **Surface** | `#0A0A0A` / `#111111` | Elevated cards, modals, drawers |
| **Border** | `#1A1A1A` / `#262626` | Subtle divisions, input borders |
| **Text Primary** | `#FAFAFA` | Headlines, body copy |
| **Text Muted** | `#737373` | Secondary labels, timestamps |
| **Accent Warm** | `#D4A574` (amber/gold) | CTAs, highlights, metallic warmth |
| **Accent Cool** | `#00D4AA` (emerald cyan) | Route lines, active states, electric accent |
| **Accent Deep** | `#6B4EFF` (violet) | 3D glow, premium moments |
| **Success** | `#10B981` | Confirmations, saved states |
| **Warning** | `#F59E0B` | Stale data, attention needed |
| **Error** | `#EF4444` | Destructive actions, failures |

### Typography

| Role | Font | Scale |
|------|------|-------|
| **Display** | **Syne** (variable, 400-800) | Hero headlines, route labels — expressive, editorial |
| **UI Sans** | **Geist** (variable, 300-700) | All UI text, forms, data — highly legible, technical warmth |
| **Mono** | **Geist Mono** | Currency amounts, timestamps, coordinates, code |

### Spacing & Radius

- **Base unit**: 4px (Tailwind default)
- **Radius**: `sm` 4px, `md` 8px, `lg` 12px, `xl` 16px, `2xl` 24px, `full` 9999px
- **Container max-width**: 1280px (content), 1536px (full-bleed moments)

### Motion

- **Durations**: fast 150ms, normal 250ms, slow 400ms
- **Easing**: `cubic-bezier(0.2, 0.6, 0.2, 1)` (Material expressive)
- **Reduced motion**: All transitions → 0ms, 3D animations → static fallback

### 3D Strategy (Rich)

| Location | Component | Fallback |
|----------|-----------|----------|
| `/` (home) | Interactive globe with trip routes as arcs | Static SVG globe + CSS route lines |
| `/explore` | Depth carousel for destination cards | Horizontal scroll with CSS transform |
| `/trips/[id]` | 3D route visualization with animated paths | SVG path with CSS stroke-dashoffset |

### Imagery

- **Destination photography**: Editorial, full-bleed, aspect-ratio 4:5 or 16:9
- **Treatment**: Subtle vignette, color-grade toward palette (cool shadows, warm highlights)
- **Loading**: Blur-up with dominant color placeholder

---

## Technical Stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| **Framework** | Next.js 15 (App Router, TypeScript) | Stable, Vercel-native, RSC support |
| **Styling** | Tailwind CSS v4 + CSS variables | Token-driven, dark-mode native, minimal runtime |
| **UI Primitives** | Radix UI (headless) + custom components | Accessible, unstyled, composable |
| **3D** | React Three Fiber + Drei | React-native Three.js, good SSR story |
| **Validation** | Zod v4 | Type-safe schemas, server + client |
| **Data Fetching** | TanStack Query v5 | Client caching, optimistic updates |
| **Forms** | React Hook Form + Zod resolver | Performant, accessible |
| **Testing** | Vitest + Testing Library + Playwright | Unit, component, e2e coverage |
| **Lint/Format** | Biome (replaces ESLint + Prettier) | Fast, unified, strict |

---

## Provider Adapter Plan

### Demo Fixtures First (M1 Complete)

| Domain | Adapter | Fixture Source |
|--------|---------|----------------|
| Flights | `FlightProvider` interface | `lib/providers/demo/flights.ts` — 12 deterministic itineraries |
| Stays | `StayProvider` interface | `lib/providers/demo/stays.ts` — 10 properties with rooms |
| Currency | `CurrencyProvider` interface | `lib/providers/demo/currency.ts` — fixed rates with timestamps |
| Web Research | `ResearchProvider` interface | `lib/providers/demo/research.ts` — curated snippets |
| Geocoding | `GeocodeProvider` interface | `lib/providers/demo/geocode.ts` — major cities + airports |

### Real Provider Integration (Behind Flags)

| Domain | Candidate | Status |
|--------|-----------|--------|
| Currency | **Frankfurter.dev** (free, ECB rates) | ✅ Selected for M1 — no key, reliable |
| Web Search | **SerpApi** / **DuckDuckGo HTML** | 🔄 Evaluate — requires key or scraping risk |
| Flights | **Duffel** / **Amadeus** | ⏳ Post-M1 — needs approval, sandbox |
| Stays | **Booking.com Affiliate** / **Expedia** | ⏳ Post-M1 — needs approval |
| Maps | **MapLibre GL + OpenStreetMap** | ✅ No key required, self-hosted tiles |

### Adapter Contract (Example)

```ts
// lib/providers/flight/types.ts
export interface FlightSearchParams {
  origin: string;      // IATA code or city
  destination: string;
  departureDate: string; // ISO date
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
  freshness: string; // ISO timestamp
  source: 'demo' | 'duffel' | 'amadeus';
}
```

---

## Page Architecture (M1)

| Route | Purpose | Key Components |
|-------|---------|----------------|
| `/` | Cinematic discovery + trip entry | Globe, hero search, recent trips |
| `/explore` | Destination search/discovery | Depth carousel, filters, save-to-trip |
| `/search/flights` | Flight search + results | Form, results grid, compare, save |
| `/search/stays` | Stay search + results | Form, map/list toggle, filters, save |
| `/tools/currency` | Currency converter | Input, swap, history, timestamp |
| `/research` | Web research drawer | Search, source cards, save-to-trip |
| `/trips/new` | Trip creation wizard | Dates, destinations, collaborators |
| `/trips/[id]` | Trip OS — route, timeline, research | 3D route, day cards, currency context |

---

## State Coverage (per designing-user-experience)

Every screen must handle:
- **Empty**: First visit, no data, no results
- **Loading**: Skeleton, progressive, streaming
- **Error**: Network, validation, provider, quota
- **Partial**: Slow connection, stale data, offline queue
- **Success**: Populated, interactive, saveable

---

## Quality Gates (M1 Definition of Done)

- [ ] `pnpm lint` passes (Biome strict)
- [ ] `pnpm typecheck` passes (tsc --noEmit)
- [ ] `pnpm test` passes (Vitest >80% coverage on domain lib)
- [ ] `pnpm build` passes (Next.js production build)
- [ ] Playwright smoke: home → explore → flight search → stay search → currency → trip create → trip view
- [ ] Playwright mobile: 375px viewport, same flow
- [ ] A11y: axe-core zero violations, keyboard nav, focus visible, semantic headings
- [ ] Performance: LCP < 2.5s, CLS < 0.1, no layout shift on 3D load
- [ ] No secrets in bundle (grep for API keys)
- [ ] Visual review: desktop 1440px, tablet 768px, mobile 375px screenshots match art direction