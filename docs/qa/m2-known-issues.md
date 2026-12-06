# M2 Persistence Layer — Known Issues

## Pre-existing Issues (Not Blocking M2)

### Lint Issues (Biome)
These exist in the original M1 codebase and are not introduced by M2:

1. **`playwright.config.ts:3`** — Bracket notation `process.env['CI']` should be `process.env.CI`
2. **`src/app/trips/new/page.tsx`** — Multiple accessibility issues:
   - SVG elements missing title/aria-label
   - Form labels not associated with inputs (description, timezone, currencies)
   - Array index used as key in destinations list
3. **`tests/setup.ts`** — Test mocks using `any` type
4. **`src/hooks/use-toast.ts`** — `forEach` callbacks returning values
5. **`src/components/ui/Input.tsx`** — `useId` called conditionally, `aria-required` on label

**Impact**: None — these are pre-existing and don't affect M2 functionality.

---

## M2-Specific Issues

### 1. Clerk Webhook Handler ✅ **IMPLEMENTED**
**File**: `src/app/api/webhooks/clerk/route.ts`
**Status**: Implemented with Svix signature verification, idempotent processing, user.created/updated/deleted handlers
**Status**: ✅ **DONE** — M2.3

### 2. Collaborator Invitation by Email ✅ **IMPLEMENTED**
**File**: `src/app/api/trips/[id]/collaborators/route.ts`
**Status**: Implemented with email-based invitations, token-based acceptance flow, role assignment
**Status**: ✅ **DONE** — M2.3

### 3. Share Token API ✅ **IMPLEMENTED** (UI pending)
**API**: `POST/GET/DELETE /api/trips/[id]/share-links`, `GET /api/share/[token]`
**Status**: API complete with SHA-256 hash storage, read-only links, expiry/revocation, 404 on invalid
**UI**: 📋 Pending — M2.4
**Priority**: Low — nice to have

### 4. M1→M2 Migration Script ✅ **IMPLEMENTED**
**Files**: `src/lib/migration/m1-to-m2.ts`, `src/lib/migration/client.ts`, `src/components/travel/MigrationBanner.tsx`
**Status**: Implemented with Zod validation, duplicate detection, partial failure handling, client-side UI banner
**Status**: ✅ **DONE** — M2.3

### 5. Currency Provider Integration ✅ **IMPLEMENTED**
**Issue**: Currency search still used demo fixtures
**Files**: `src/lib/providers/frankfurter.ts`, `src/lib/providers/factory.ts`, `src/components/travel/CurrencyConverter.tsx`
**Status**: Implemented Frankfurter.dev (ECB rates) with caching, retry logic, stale-while-revalidate, demo fallback
**Status**: ✅ **DONE** — M2.4

### 6. Flight Provider Integration ✅ **IMPLEMENTED**
**Issue**: Flight search still used demo fixtures
**Files**: `src/lib/providers/duffel.ts`, `src/lib/providers/factory.ts`, `src/components/travel/FlightCard.tsx`, `src/app/search/flights/page.tsx`
**Status**: Implemented Duffel API (airline data) with retry logic, demo fallback, no offer caching (offers expire 24-48h)
**Status**: ✅ **DONE** — M2.5

### 7. Hotel Provider Integration ✅ **IMPLEMENTED (Adapter Ready)**
**Issue**: Stay search still used demo fixtures
**Files**: `src/lib/providers/amadeus.ts`, `src/lib/providers/factory.ts`, `src/components/travel/StayCard.tsx`, `src/app/search/stays/page.tsx`
**Status**: Implemented Amadeus API (hotel data) with OAuth 2.0 token management, retry logic, no availability caching (prices change rapidly), demo fallback
**Status**: ✅ **DONE (Adapter Ready)** — M2.6
**Note**: Adapter implemented with mocked tests passing; **not live-verified** with real Amadeus credentials. Production use requires valid Amadeus Self-Service credentials from https://developers.amadeus.com/self-service

### 8. Research Provider Integration ✅ **IMPLEMENTED (Adapter Ready)**
**Issue**: Web research search still used demo fixtures
**Files**: `src/lib/providers/serpapi.ts`, `src/lib/providers/factory.ts`, `src/app/research/page.tsx`
**Status**: Implemented SerpApi (web search) with 100+ engines, caching (1h TTL), retry logic (429/5xx), locale-aware search, recency filters, type inference (official/guide/video/review/forum/blog/article), source quality scoring, deduplication by URL, demo fallback
**Status**: ✅ **DONE (Adapter Ready)** — M2.7
**Note**: 32 unit tests passing; adapter implemented with mocked tests; demo fallback when SerpApi unavailable. **Not live-verified** — requires valid SerpApi credentials for production verification. Check current SerpApi pricing and free tier at https://serpapi.com/pricing. Confidence scoring is a source-quality heuristic, not factual accuracy verification.

### 7. Duplicate Prevention Edge Cases
**API**: `POST /api/trips/[id]/saved-items`
**Issue**: Flight duplicate check uses `reference` field; some providers may not have it
**Workaround**: Falls back to allowing duplicates if reference missing
**Priority**: Low — minor data quality

### 7. No WebSocket/SSE for Real-time Collaboration
**Issue**: Multiple editors see stale data until refresh
**Workaround**: Manual refresh; real-time planned for M2.4
**Priority**: Low — single-editor workflows unaffected

### 8. Demo Trip ID Collision Risk
**Function**: `createDemoTripId()` uses timestamp + random
**Issue**: Theoretical collision possible under high concurrency
**Workaround**: Negligible risk in demo; production uses CUID2
**Priority**: Very Low

---

## Configuration Issues

### 1. Clerk Redirect URLs
**Issue**: Clerk dashboard must have correct redirect URLs for localhost and preview deployments
**Fix**: Add `http://localhost:3000/*` and Vercel preview URLs in Clerk dashboard

### 2. Neon Database Region
**Issue**: Neon project region should match Vercel deployment region for low latency
**Fix**: Create Neon project in same region (e.g., `us-east-1` / `iad1`)

### 3. Database Connection Pooling
**Issue**: Neon serverless driver handles pooling automatically, but high concurrency may hit limits
**Monitor**: Watch for `too many connections` errors in production

---

## Testing Gaps

### 1. E2E Tests for Authenticated Flows ✅ **PARTIALLY ADDRESSED**
**Status**: 11 E2E smoke tests passing (chromium)
**Covered**: Home page, navigation, flight/stay/currency/research pages, trip creation wizard, trip detail page, accessibility
**Still Missing**: 
- Clerk sign-in/sign-up flow (demo mode bypasses)
- Authenticated trip ownership enforcement
- Collaborator permission flows
- Share token access via public URL

### 2. Database Failure Handling
**Missing**: Tests for:
- Connection timeout
- Constraint violations
- Deadlock retry logic

### 3. Migration Rollback
**Missing**: Down migration scripts and rollback tests

---

## Performance Considerations

### 1. N+1 Query Risk
**Location**: `GET /api/trips/[id]` fetches relations in `Promise.all`
**Status**: Acceptable for current scale; monitor if relations grow

### 2. Missing Indexes
**Potential**: `trips.updatedAt` index exists but `trips.createdAt` could help sorting
**Action**: Monitor query plans in production

### 3. JSONB Flight Data
**Risk**: `transports.flightData` JSONB can grow large
**Mitigation**: Consider separate table if querying inside JSONB becomes needed

---

## Security Notes

### 1. Input Validation
All API routes use Zod schemas — no raw input reaches database

### 2. Authorization
Every mutating endpoint checks `requireTripAccess()` with appropriate role

### 3. Demo Mode Isolation
Demo trips never touch database; `demo-` prefix prevents collision

### 4. Clerk Secret Keys
Never exposed to client; only used in server actions and API routes

---

## Resolution Tracking

| Issue | Status | Target | Owner |
|-------|--------|--------|-------|
| Clerk webhook | ✅ **Done** | M2.3 | — |
| Email collaborator invite | ✅ **Done** | M2.3 | — |
| Share token UI | Open | M2.4 | — |
| M1→M2 migration | ✅ **Done** | M2.3 | — |
| Real-time collab | Open | M2.4 | — |
| E2E auth tests | Open | M2.3 | — |
| Flight provider (Duffel) | ✅ **Done** | M2.5 | — |
| Hotel provider (Amadeus) | ✅ **Done (Adapter Ready)** | M2.6 | — |
| Research provider (SerpApi) | ✅ **Done (Adapter Ready)** | M2.7 | — |
| Vercel Preview deployment | ✅ **Done** | M2.9 | https://span-ku3kt21nd-samprit2.vercel.app |
| Currency (Frankfurter) | ✅ **Live** | M2.10 | Frankfurter.dev (ECB) — free, no key |
| Non-production database | ✅ **Done** | M2.10 | Neon migrations applied; 14 tables |
| Clerk authentication | ✅ **Done** | M2.10 | Clerk linked, keys in Vercel Preview |
| Clerk redirect URLs | Config | Deploy | DevOps |
| Neon region | Config | Deploy | DevOps |