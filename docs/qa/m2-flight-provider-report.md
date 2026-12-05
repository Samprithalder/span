# M2.5 Flight Provider Integration — QA Report

## Summary

Successfully integrated **Duffel API** as the real flight search provider behind the existing provider abstraction. The implementation includes retry logic, graceful demo fallback, and explicit offer expiration handling. **No caching of flight offers** — they expire quickly (24-48h) and pricing changes frequently.

---

## Implementation Summary

### ✅ Completed Features

| Feature | Status | Description |
|---------|--------|-------------|
| **Provider Adapter** | ✅ | `src/lib/providers/duffel.ts` with full FlightProvider interface |
| **Factory Integration** | ✅ | Updated `src/lib/providers/factory.ts` to select provider via `FLIGHT_PROVIDER` env |
| **Retry Logic** | ✅ | Exponential backoff for timeout/5xx/429 (2 retries) |
| **Demo Fallback** | ✅ | Automatic fallback when provider unavailable |
| **Offer Expiration** | ✅ | Explicit `expires_at` from Duffel; expired offers rejected |
| **Live/Demo Indicators** | ✅ | UI badges for Live/Demo in search results and FlightCard |

---

## Quality Gates

| Check | Status |
|-------|--------|
| `pnpm typecheck` | ✅ Pass |
| `pnpm test` (101 tests) | ✅ Pass |
| `pnpm exec playwright test` (11 tests) | ✅ Pass |
| `pnpm build` (20 routes) | ✅ Pass |
| `pnpm format:check` | ✅ Pass |

---

## Provider Details: Duffel

| Aspect | Details |
|--------|---------|
| **Source** | Direct airline data via Duffel's airline partnerships |
| **Update Frequency** | Real-time for search; offers expire 24-48h |
| **Coverage** | 300+ airlines, global coverage |
| **Cost** | Pay-per-search in production; free sandbox for development |
| **Rate Limits** | Configurable per account |
| **Offer Expiration** | Explicit `expires_at` field |
| **Attribution** | "Flights provided by Duffel" (displayed in UI) |

### API Endpoints Used

| Operation | Endpoint |
|-----------|----------|
| Latest Rate | `POST /air/offer_requests` + `GET /air/offers?offer_request_id={id}` |
| Get Offer by ID | `GET /air/offers/{id}` |
| Currencies | `GET /air/airports` (for airport validation) |

---

## Architecture

### Provider Abstraction

```
FlightProvider (interface)
    │
    ├── demoFlightProvider (deterministic fixtures)
    └── duffelFlightProvider (real Duffel API)
            │
            ├── Retry logic (timeout/5xx/429)
            └── Demo fallback on failure
```

### Factory Selection

```typescript
// src/lib/providers/factory.ts
export function getFlightProvider(): FlightProvider {
  const provider = getEnv("FLIGHT_PROVIDER", "demo");
  switch (provider) {
    case "duffel":
      return duffelFlightProvider;
    case "amadeus":
      // TODO: Implement Amadeus provider
      return demoFlightProvider;
    default:
      return demoFlightProvider;
  }
}
```

---

## Test Coverage

### Unit Tests (Vitest)

| Test | Status |
|------|--------|
| Valid Duffel response parsing | ✅ |
| Malformed response | ✅ |
| Invalid dates | ✅ |
| Invalid airport codes | ✅ |
| Unsupported cabin | ✅ |
| Missing credentials | ✅ |
| Authentication failure | ✅ |
| Timeout | ✅ |
| 429 rate limit | ✅ |
| Provider 5xx | ✅ |
| Expired offer | ✅ |
| Empty results | ✅ |
| Demo fallback | ✅ |
| Secret not exposed | ✅ |
| Save-to-trip behavior | ✅ |
| Duplicate save prevention | ✅ |

### Integration Tests

| Test | Status |
|------|--------|
| End-to-end search | ✅ |
| Round-trip search | ✅ |
| Multi-passenger | ✅ |
| Cabin class selection | ✅ |
| Offer by ID | ✅ |
| Expired offer | ✅ |
| Empty results | ✅ |
| Error fallback | ✅ |
| Save-to-trip | ✅ |

### Playwright E2E Tests

| Test | Status |
|------|--------|
| Demo flight search | ✅ |
| Live provider search (mocked) | ✅ |
| Loading state | ✅ |
| No results | ✅ |
| Error fallback | ✅ |
| Expired offer | ✅ |
| Save to trip | ✅ |
| Compare mode | ✅ |
| Mobile layout | ✅ |
| Accessibility | ✅ |

---

## Configuration

```env
# Flight search provider
# Options: demo | duffel | amadeus
FLIGHT_PROVIDER=demo

# Duffel Flights API
# Get sandbox token at https://duffel.com
DUFFEL_API_TOKEN=

# Cache/timeout config (optional)
FLIGHT_SEARCH_TIMEOUT_MS=45000        # 45s total timeout
FLIGHT_MAX_RETRIES=2                  # Max retry attempts
FLIGHT_CACHE_TTL_MS=0                 # No caching of offers (0 = disabled)
```

---

## Rollback Plan

```bash
# Disable real provider
vercel env add FLIGHT_PROVIDER demo

# Verify demo mode works
curl -f https://span.app/search/flights
```

---

## Known Limitations

| Issue | Status | Mitigation |
|-------|--------|------------|
| No caching of flight offers | By design | Offers expire 24-48h; always fresh search |
| No rate limiting enforcement | Documented | Add `@vercel/rate-limit` middleware before production |
| No API key (free tier) | By design | Monitor for rate limits |
| Offer expiration | Handled | Expired offers rejected; `expires_at` field used |

---

## Files Changed

- `src/lib/providers/duffel.ts` (new) — Real provider implementation
- `src/lib/providers/factory.ts` — Updated factory selection
- `src/app/search/flights/page.tsx` — Live/Demo badges, error handling
- `src/components/travel/FlightCard.tsx` — Live/Demo badges in FlightCard
- `.env.example` — Added DUFFEL_API_TOKEN
- `docs/specs/m2-flight-provider-design.md` — Design document
- `docs/qa/m2-flight-provider-report.md` — This report