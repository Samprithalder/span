# Span — Trip Operating System

> **The trip operating system that connects where you go, when you're there, and what matters in between.**

A calm, cinematic travel planning application built with Next.js 15, React Three Fiber, and a provider-agnostic architecture. Plan trips visually — from destination discovery to flight/stay search, currency conversion, research, and timeline assembly.

![Span Demo](docs/images/hero.png)

---

## Features

- **Cinematic Discovery** — Interactive 3D globe with trip routes, editorial destination cards
- **Flight Search** — Compare times, prices, baggage, stops with deep links to book
- **Stay Search** — Hotels, apartments, villas with map view, filters, and room selection
- **Currency Converter** — 20+ currencies, real-time rates (ECB), 30-day history, recent conversions
- **Destination Research** — Search guides, articles, videos; save to trip with source context
- **Trip Timeline** — Day-by-day visual timeline with transport, stays, activities, and research
- **Trip Persistence (M2)** — Authenticated trip storage with Neon Postgres, Clerk auth, role-based access
- **Trip Sharing (M2)** — Secure read-only share links with expiry and revocation
- **Collaboration (M2)** — Invite editors/viewers, role-based access control, invitation flow
- **LocalStorage Migration (M2)** — Import M1 demo trips to authenticated account
- **Provider-Agnostic** — Demo fixtures work offline; real providers behind environment flags

---

## Quick Start

### Prerequisites

- Node.js 22+ (LTS)
- pnpm 12+ (recommended) or npm

### Installation

```bash
# Clone and install
git clone <repository-url>
cd span
pnpm install

# Start development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) — the app runs in **demo mode** with realistic simulated data. No API keys required.

---

## Demo Mode vs Production

| Feature | Demo Mode | Production |
|---------|-----------|------------|
| Flights | 12 deterministic offers | **Duffel** / Amadeus |
| Stays | 10 properties with rooms | Booking.com / Expedia |
| Currency | Fixed rates + Frankfurter.dev (ECB) | Frankfurter.dev + caching |
| Research | Curated content per destination | SerpApi / Crawlbase |
| Maps | Static SVG fallback | MapLibre GL + self-hosted tiles |
| 3D Globe | React Three Fiber (code-split) | Same + progressive enhancement |

**All features work in demo mode.** Set environment variables to enable real providers.

---

## Configuration

### Environment Variables

Create `.env.local` from `.env.example`:

```bash
cp .env.example .env.local
```

| Variable | Default | Options | Description |
|----------|---------|---------|-------------|
| `FLIGHT_PROVIDER` | `demo` | `demo` \| `duffel` \| `amadeus` | Flight search provider |
| `STAY_PROVIDER` | `demo` | `demo` \| `booking` \| `expedia` | Accommodation provider |
| `CURRENCY_PROVIDER` | `demo` | `demo` \| `frankfurter` | Exchange rate provider |
| `RESEARCH_PROVIDER` | `demo` | `demo` \| `serpapi` | Web search provider |
| `GEOCODE_PROVIDER` | `demo` | `demo` \| `maplibre` | Geocoding provider |
| `DATABASE_URL` | — | PostgreSQL connection string | **Required for M2 persistence** (Neon/Vercel Postgres) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | — | Clerk publishable key | **Required for M2 auth** |
| `CLERK_SECRET_KEY` | — | Clerk secret key | **Required for M2 auth** |
| `CLERK_WEBHOOK_SECRET` | — | Clerk webhook secret | For user sync webhooks |

**Real providers require API credentials and approval.** See [Provider Setup](#provider-setup).

---

## Project Structure

```
span/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── (marketing)/        # Public: home, explore, currency
│   │   ├── (app)/              # App: trips, search, research
│   │   └── api/                # Server-only API routes
│   ├── components/
│   │   ├── ui/                 # Radix primitives (Button, Input, Card...)
│   │   ├── travel/             # Domain: Globe, FlightCard, StayCard...
│   │   └── layout/             # Header, Footer
│   ├── lib/
│   │   ├── providers/          # Adapter factory + interfaces
│   │   ├── demo/               # Deterministic fixtures
│   │   ├── domain/             # Zod schemas + TypeScript types
│   │   └── utils/              # Helpers (formatting, dates, cn)
│   └── hooks/                  # React hooks (use-toast)
├── tests/
│   ├── unit/                   # Vitest + Testing Library
│   ├── component/              # Component tests
│   └── e2e/                    # Playwright smoke tests
├── .env.example                # Environment template
├── AGENTS.md                   # Agent instructions
├── vitest.config.ts            # Vitest configuration
├── playwright.config.ts        # Playwright configuration
└── pnpm-workspace.yaml         # pnpm config
```

---

## M2 Status (Persistence Layer)

| Milestone | Status | Description |
|-----------|--------|-------------|
| M1: Core UI & Demo Fixtures | ✅ Complete | 15 routes, cinematic UI, demo data |
| M2.1: Database Schema & Auth | ✅ Complete | 11 tables, Clerk auth, Drizzle ORM |
| M2.2: Trip CRUD & API | ✅ Complete | Full trip/item CRUD, authZ |
| **M2.3: Collaboration & Sharing** | ✅ **Complete** | Webhooks, share tokens, collaborators, migration |
| **M2.4: Currency Provider** | ✅ **Complete** | Frankfurter.dev (ECB rates), caching, stale fallback |
| **M2.5: Flight Provider** | ✅ **Complete** | Duffel API (airline data), caching, retry logic, demo fallback |
| **M2.6: Hotel Provider** | ✅ **Complete** | Amadeus API (hotel data), OAuth 2.0, retry logic, demo fallback |
| **M2.7: Research Provider** | ✅ **Complete** | SerpApi (web search), caching, retry logic, demo fallback |

### Quality Gates (M2.3)

| Check | Status |
|-------|--------|
| TypeScript typecheck | ✅ Pass |
| Unit tests (Vitest) | ✅ 101 tests pass |
| E2E tests (Playwright) | ✅ 11 smoke tests pass |
| Production build | ✅ 20 routes |
| Lint | ⚠️ Pre-existing only |

---

## Development

### Commands

```bash
# Development
pnpm dev                 # Start dev server with Turbopack
pnpm build               # Production build
pnpm start               # Run production server

# Quality
pnpm lint                # Biome lint
pnpm typecheck           # TypeScript check (tsc --noEmit)
pnpm test                # Vitest unit tests
pnpm test:ui             # Vitest UI
pnpm test:e2e            # Playwright e2e tests
pnpm test:e2e:ui         # Playwright UI

# CI Pipeline
pnpm ci                  # lint + typecheck + test + build
```

### Code Style

- **Biome** for linting + formatting (replaces ESLint + Prettier)
- **TypeScript strict mode** enabled
- **Radix UI primitives** for accessible components
- **Tailwind CSS v4** with CSS variables for theming

---

## Testing

### Unit Tests (Vitest)

```bash
pnpm test                # Run all tests
pnpm test -- --watch     # Watch mode
pnpm test -- --coverage  # Coverage report
```

**Target**: >80% coverage on `lib/domain` and `lib/providers`

### E2E Tests (Playwright)

```bash
pnpm test:e2e            # Run all browsers
pnpm test:e2e -- --headed # Headed mode
pnpm test:e2e -- --debug  # Debug mode
pnpm test:e2e:ui         # Playwright UI
```

**Smoke tests cover**: Home → Explore → Flight Search → Stay Search → Currency → Trip Create → Trip View (desktop + mobile)

---

## Provider Setup

### Currency (Frankfurter.dev) — Recommended First

Free, no API key, ECB rates, hourly updates.

```bash
CURRENCY_PROVIDER=frankfurter
```

### Flights (Duffel)

1. Apply at [duffel.com](https://duffel.com) for sandbox access
2. Get API token
3. Set env vars:
```bash
FLIGHT_PROVIDER=duffel
DUFFEL_API_TOKEN=your_token
```

**Features**:
- 300+ airlines, global coverage
- Rich offer data (baggage, cabin, deep links, conditions)
- Real-time offer expiration tracking (`expires_at`)
- No caching of offers — always fresh search (offers expire 24-48h)
- Automatic demo fallback when provider unavailable
- Retry logic for transient failures (timeout, 5xx, 429)

**Configuration**:
```bash
# Optional cache/timeout config
FLIGHT_SEARCH_TIMEOUT_MS=45000        # 45s total timeout
FLIGHT_MAX_RETRIES=2                  # Max retry attempts
FLIGHT_CACHE_TTL_MS=0                 # No caching of offers (0 = disabled)
```

**Attribution**: "Flights provided by Duffel" (displayed in UI)

### Stays (Amadeus)

1. Apply at [developers.amadeus.com](https://developers.amadeus.com) for sandbox access
2. Get Client ID and Client Secret
3. Set env vars:
```bash
STAY_PROVIDER=amadeus
AMADEUS_CLIENT_ID=your_client_id
AMADEUS_CLIENT_SECRET=your_client_secret
```

**Features**:
- 180,000+ hotels globally
- Rich property data (rooms, rates, amenities, images, policies)
- Room-level pricing with taxes/fees breakdown
- Cancellation policies per rate
- Automatic demo fallback when provider unavailable
- Retry logic for transient failures (timeout, 5xx, 429)

**Configuration**:
```bash
# Optional cache/timeout config
STAY_SEARCH_TIMEOUT_MS=30000        # 30s total timeout
STAY_MAX_RETRIES=2                  # Max retry attempts
STAY_CACHE_TTL_MS=0                 # No caching of availability (0 = disabled)
```

**Attribution**: "Hotel data via Amadeus" (displayed in UI)

### Stays (Booking.com Affiliate) — Alternative

### Web Research (SerpApi)

1. Sign up at [serpapi.com](https://serpapi.com) (plan-dependent free tier)
2. Get API key
3. Set env vars:
```bash
RESEARCH_PROVIDER=serpapi
SERPAPI_KEY=your_key
```

**Features**:
- 100+ search engines (Google, Bing, DuckDuckGo, YouTube, etc.)
- Rich result metadata (snippets, thumbnails, rich snippets, sitelinks)
- Location-aware search with country/language support
- Recency filtering (day/week/month/year)
- Safe search controls
- Automatic demo fallback when provider unavailable
- Retry logic for transient failures (timeout, 5xx, 429)

**Configuration**:
```bash
# Optional cache/timeout config
RESEARCH_SEARCH_TIMEOUT_MS=15000        # 15s total timeout
RESEARCH_MAX_RETRIES=2                  # Max retry attempts
RESEARCH_CACHE_TTL_MS=3600000           # 1h cache for search results (optional)
```

**Attribution**: "Search results via SerpApi" (displayed in UI)

**Note**: Free tier allowance is plan-dependent. Check current SerpApi pricing at https://serpapi.com/pricing.

### Maps (MapLibre GL + Self-hosted Tiles)

No API key needed for OpenStreetMap tiles. For production, self-host tiles or use a tile provider.

```bash
GEOCODE_PROVIDER=maplibre
```

---

## Deployment (Vercel)

### Automatic Deployment

1. Push to GitHub
2. Import in Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

### Manual Deployment

```bash
# Install Vercel CLI
pnpm i -g vercel

# Login and deploy Preview
vercel login
vercel

# Deploy Production (authorized only)
vercel --prod
```

### Environment Variables in Vercel

Add in **Project Settings → Environment Variables** (use **Secrets** for credentials):

| Variable | Preview | Production | Required |
|----------|---------|------------|----------|
| `FLIGHT_PROVIDER` | `demo` | `demo` / `duffel` | No |
| `STAY_PROVIDER` | `demo` | `demo` / `amadeus` | No |
| `CURRENCY_PROVIDER` | `demo` | `frankfurter` | No |
| `RESEARCH_PROVIDER` | `demo` | `demo` / `serpapi` | No |
| `GEOCODE_PROVIDER` | `demo` | `demo` / `maplibre` | No |
| `DUFFEL_API_TOKEN` | (empty) | Real key | Only for live flights |
| `AMADEUS_CLIENT_ID` | (empty) | Real key | Only for live stays |
| `AMADEUS_CLIENT_SECRET` | (empty) | Real key | Only for live stays |
| `SERPAPI_KEY` | (empty) | Real key | Only for live research |
| `DATABASE_URL` | Neon preview branch | Neon main branch | Yes (persistence) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk preview | Clerk production | Yes (auth) |
| `CLERK_SECRET_KEY` | Clerk preview | Clerk production | Yes (auth) |
| `CLERK_WEBHOOK_SECRET` | Clerk preview | Clerk production | Yes (webhooks) |
| `NEXT_PUBLIC_APP_URL` | `https://<preview>.vercel.app` | `https://span.app` | Yes |

**Default Preview Configuration** (safe demo mode):
```bash
FLIGHT_PROVIDER=demo
STAY_PROVIDER=demo
CURRENCY_PROVIDER=demo
RESEARCH_PROVIDER=demo
GEOCODE_PROVIDER=demo
```

### Build Configuration

`vercel.json` is not needed — Next.js 15 auto-detects. For custom config:

```json
// vercel.json
{
  "buildCommand": "pnpm run build",
  "devCommand": "pnpm run dev",
  "installCommand": "pnpm install",
  "framework": "nextjs",
  "regions": ["iad1"],
  "functions": {
    "src/app/api/**/*.ts": {
      "maxDuration": 30
    }
  }
}
```

### Preview Deployment Checklist

See [docs/deployment/preview-checklist.md](docs/deployment/preview-checklist.md) for full verification steps.

### Production Deployment

Requires explicit authorization. See [docs/deployment/preview-checklist.md](docs/deployment/preview-checklist.md#production-deployment-separate-authorization-required).

---

## Accessibility

- **WCAG 2.1 AA** compliant
- Semantic HTML, proper heading hierarchy
- Focus visible, full keyboard navigation
- ARIA labels and live regions
- Reduced motion support (`prefers-reduced-motion`)
- Screen reader tested with NVDA/VoiceOver
- Color contrast verified (4.5:1 text, 3:1 UI)

---

## Performance

- **LCP**: < 2.5s (globe lazy-loaded, hero image optimized)
- **CLS**: < 0.1 (reserved space for 3D, font preloading)
- **TBT**: < 200ms (code-split 3D, defer non-critical)
- **Bundle**: < 150KB initial JS (3D chunks lazy)

---

## Security

- No secrets in client bundles
- API keys only in server environment
- Input validation with Zod on all API routes
- Rate limiting on search endpoints
- CSP headers via `next.config.js`
- Dependency scanning in CI

---

## Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feat/amazing-feature`
3. Follow AGENTS.md for code style
4. Run quality gates: `pnpm ci`
5. Commit with conventional messages
6. Push and open PR

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

## Acknowledgments

- **Design Inspiration**: Editorial travel photography, cartography, field notes
- **Fonts**: [Syne](https://github.com/bonjourmonde/Syne) by Bonjour Monde, [Geist](https://vercel.com/font) by Vercel
- **Icons**: [Lucide](https://lucide.dev/)
- **3D**: [React Three Fiber](https://r3f.docs.pmnd.rs/) + [Drei](https://drei.docs.pmnd.rs/)
- **Maps**: [MapLibre GL](https://maplibre.org/)
- **Data**: [Frankfurter.dev](https://api.frankfurter.dev) (ECB rates), [OpenStreetMap](https://www.openstreetmap.org/)

---

## Support

- **Issues**: [GitHub Issues](https://github.com/your-org/span/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-org/span/discussions)
- **Security**: security@span.app

---

**Built with care for travelers who plan.**