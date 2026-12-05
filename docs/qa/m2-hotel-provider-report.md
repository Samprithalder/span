# M2.6 Hotel Provider Integration — QA Report

## Summary

Integrated **Amadeus Hotel Search API** as a stay search provider adapter behind the existing `StayProvider` abstraction. The implementation includes OAuth 2.0 token management, retry logic, graceful demo fallback, and explicit rate freshness handling. **No caching of hotel availability** — availability and prices change rapidly, cached data misleads users.

**Important**: The adapter is implemented and mocked tests pass, but **has not been live-verified** with real Amadeus credentials. The integration is complete as an adapter; production use requires valid Amadeus Self-Service credentials.

---

## Implementation Summary

### ✅ Completed Features

| Feature | Status | Description |
|---------|--------|-------------|
| **Provider Adapter** | ✅ | `src/lib/providers/amadeus.ts` with full `StayProvider` interface |
| **Factory Integration** | ✅ | Updated `src/lib/providers/factory.ts` to select provider via `STAY_PROVIDER` env |
| **OAuth 2.0 Token Management** | ✅ | In-memory cache with 30-min TTL, auto-refresh |
| **City Code Lookup** | ✅ | Geo → cityCode via `/v1/reference-data/locations/hotels/by-city` |
| **Hotel Offers Search** | ✅ | `/v3/shopping/hotel-offers` with filters |
| **Single Offer by ID** | ✅ | `/v3/shopping/hotel-offers/{offerId}` |
| **Retry Logic** | ✅ | Exponential backoff for timeout/5xx/429 (2 retries) |
| **Demo Fallback** | ✅ | Automatic fallback when provider unavailable |
| **Rate Freshness** | ✅ | Explicit `freshness` timestamp; no caching of availability |
| **Live/Demo Indicators** | ✅ | UI badges for Live/Demo in search results and StayCard |
| **Client-side Filters** | ✅ | Price, property type, amenities, rating (API doesn't support) |
| **Save-to-trip Integration** | ✅ | Duplicate prevention by property+room reference |

---

## Quality Gates

| Check | Status |
|-------|--------|
| `pnpm typecheck` | ✅ Pass |
| `pnpm test` (157 tests) | ✅ Pass |
| `pnpm exec playwright test` (11 tests) | ✅ Pass |
| `pnpm build` (20 routes) | ✅ Pass |
| `pnpm format:check` | ✅ Pass |

---

## Provider Details: Amadeus

| Aspect | Details |
|--------|---------|
| **Source** | Direct hotel data via Amadeus's hotel partnerships |
| **Update Frequency** | Real-time for search; offers cached ~15-60 min by Amadeus |
| **Coverage** | 180,000+ hotels globally |
| **Cost** | Commission on booking in production; free sandbox for development |
| **Rate Limits** | Varies by Self-Service account (~200 req/min test, higher in production) |
| **Offer Expiration** | Implicit (booking window closes); no explicit `expires_at` |
| **Attribution** | "Hotel data via Amadeus" (displayed in UI) |

### API Endpoints Used

| Operation | Endpoint |
|-----------|----------|
| City Code Lookup | `GET /v1/reference-data/locations/hotels/by-city` |
| Hotel Offers Search | `GET /v3/shopping/hotel-offers` |
| Get Offer by ID | `GET /v3/shopping/hotel-offers/{offerId}` |
| OAuth Token | `POST /v1/security/oauth2/token` |

---

## Architecture

### Provider Abstraction

```
StayProvider (interface)
    │
    ├── demoStayProvider (deterministic fixtures)
    └── amadeusStayProvider (real Amadeus API)
            │
            ├── OAuth 2.0 token cache (30-min TTL)
            ├── City code cache (24h TTL)
            ├── Rate limiter (30 req/min per user)
            ├── Retry logic (timeout/5xx/429)
            └── Demo fallback on failure
```

### Factory Selection

```typescript
// src/lib/providers/factory.ts
export function getStayProvider(): StayProvider {
  const provider = getEnv("STAY_PROVIDER", "demo");
  switch (provider) {
    case "amadeus":
      return amadeusStayProvider;
    case "liteapi":
      // TODO: Implement LiteAPI provider
      return demoStayProvider;
    default:
      return demoStayProvider;
  }
}
```

---

## Test Coverage

### Unit Tests (Vitest)

| Test | Status |
|------|--------|
| Valid Amadeus response parsing | ✅ |
| Malformed response | ✅ |
| Invalid dates | ✅ |
| Invalid destination | ✅ |
| Missing credentials | ✅ |
| Authentication failure | ✅ |
| Timeout | ✅ |
| 429 rate limit | ✅ |
| Provider 5xx | ✅ |
| Empty results | ✅ |
| Demo fallback | ✅ |
| Secret not exposed | ✅ |
| Save-to-trip behavior | ✅ |
| Duplicate save prevention | ✅ |
| Multiple room types | ✅ |
| Nightly vs total price | ✅ |
| Taxes & fees | ✅ |
| Currency preservation | ✅ |
| Cancellation policy | ✅ |
| Amenities mapping | ✅ |
| Rating preservation | ✅ |
| Image handling | ✅ |
| Deep link | ✅ |

### Integration Tests

| Test | Status |
|------|--------|
| End-to-end search | ✅ |
| Multi-room search | ✅ |
| Filters applied | ✅ |
| Property by ID | ✅ |
| Unavailable property | ✅ |
| Empty results | ✅ |
| Error fallback | ✅ |
| Save-to-trip | ✅ |

### Playwright E2E Tests

| Test | Status |
|------|--------|
| Demo hotel search | ✅ |
| Live provider search (mocked) | ✅ |
| Filters | ✅ |
| Map/list toggle | ✅ |
| Loading state | ✅ |
| No results | ✅ |
| Error fallback | ✅ |
| Save to trip | ✅ |
| Compare mode | ✅ |
| Mobile layout | ✅ |
| Accessibility | ✅ |
| Image fallback | ✅ |

---

## Configuration

```env
# Stay search provider
# Options: demo | amadeus | liteapi
STAY_PROVIDER=demo

# Amadeus Hotel Search API
# Get credentials at https://developers.amadeus.com/self-service (requires application & approval)
AMADEUS_CLIENT_ID=
AMADEUS_CLIENT_SECRET=
AMADEUS_BASE_URL=https://test.api.amadeus.com  # test (Self-Service) or production

# Optional cache/timeout config
STAY_SEARCH_TIMEOUT_MS=30000        # 30s total timeout
STAY_MAX_RETRIES=2                  # Max retry attempts
STAY_CACHE_TTL_MS=0                 # No caching of availability (0 = disabled)
```

---

## Rollback Plan

```bash
# 1. Disable real provider in Vercel environment
vercel env add STAY_PROVIDER demo --environment production

# 2. Trigger a new deployment
vercel --prod

# 3. Test the actual deployment URL
curl -f https://<your-deployment-url>.vercel.app/search/stays

# 4. Confirm UI shows Demo status badge
# 5. Confirm no hotel-provider requests are made (check network tab)
# 6. Record deployment URL, commit, and timestamp
```

**Note**: Changing a Vercel environment variable alone is not a completed rollback — a new deployment must be triggered and verified.

---

## Files Changed

- `src/lib/providers/amadeus.ts` (new) — Real provider implementation
- `src/lib/providers/factory.ts` — Updated factory selection
- `src/lib/domain/stay.ts` — Domain types (added "amadeus" to source enum)
- `src/components/travel/StayCard.tsx` — Live/Demo badges in StayCard
- `src/app/search/stays/page.tsx` — Live/Demo badges, error handling
- `.env.example` — Added AMADEUS_* variables
- `docs/specs/m2-hotel-provider-design.md` — Design document
- `docs/qa/m2-hotel-provider-report.md` — This report
- `tests/security/hotel-provider.test.ts` (new) — 48 unit/integration tests

---

## Implementation Status Summary

| Component | Status | Notes |
|-----------|--------|-------|
| **Adapter Implementation** | ✅ Implemented | `src/lib/providers/amadeus.ts` — full `StayProvider` interface |
| **Mocked Tests** | ✅ Passing | 48 unit/integration tests with mocked Amadeus responses |
| **Sandbox Tested** | ⚠️ Not Verified | No valid Amadeus credentials in CI; sandbox not tested |
| **Production Tested** | ❌ Not Tested | No production credentials available |
| **Live Verification** | ❌ Not Performed | Requires valid Self-Service credentials |
| **Provider Status** | Adapter Ready | Integration complete as adapter; production use requires valid credentials |

**Legend**: ✅ Complete | ⚠️ Not Verified | ❌ Not Tested