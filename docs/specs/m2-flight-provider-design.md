# M2.5 Flight Provider Integration Design

## Overview

Integrate **Duffel API** as the real flight search provider behind the existing provider abstraction. Duffel provides a modern flight search API with sandbox access for development.

---

## Selected Provider: Duffel

### Why Duffel?

| Factor | Assessment |
|--------|------------|
| **Cost** | Pay-per-search in production; free sandbox for development |
| **Coverage** | 300+ airlines, global coverage |
| **Features** | Rich offer data (baggage, cabin, deep links, conditions) |
| **Auth** | Bearer token (API key) |
| **Sandbox** | Full sandbox environment for development |
| **Rate Limits** | Configurable per account |
| **Offer Expiration** | Explicit `expires_at` field |

### Alternative: Amadeus

- Also has sandbox, but requires approval process
- **Decision**: Duffel preferred for faster integration; Amadeus can be added later

---

## API Endpoints & Response Shapes

### 1. Create Offer Request (Search)

**Endpoint**: `POST https://api.duffel.com/air/offer_requests`

**Request Body**:
```json
{
  "data": {
    "slices": [
      {
        "origin": "JFK",
        "destination": "LHR",
        "departure_date": "2026-01-15"
      }
    ],
    "passengers": [
      { "type": "adult" }
    ],
    "cabin_class": "economy"
  }
}
```

**Response**: Offer Request with `id`, `slices`, `passengers`, `cabin_class`

---

### 2. List Offers

**Endpoint**: `GET https://api.duffel.com/air/offers?offer_request_id={id}`

**Response**:
```json
{
  "data": [
    {
      "id": "off_...",
      "offer_request_id": "oreq_...",
      "expires_at": "2026-01-15T10:00:00Z",
      "owner": { "id": "org_...", "name": "Duffel", "type": "airline" },
      "total_amount": "500.00",
      "total_currency": "USD",
      "base_amount": "400.00",
      "tax_amount": "100.00",
      "slices": [
        {
          "id": "sli_...",
          "origin": { "type": "airport", "code": "JFK", ... },
          "destination": { "type": "airport", "code": "LHR", ... },
          "departing_at": "2026-01-15T10:00:00Z",
          "arriving_at": "2026-01-15T22:00:00Z",
          "duration": "PT7H0M",
          "segments": [
            {
              "id": "seg_...",
              "origin": { "type": "airport", "code": "JFK", ... },
              "destination": { "type": "airport", "code": "LHR", ... },
              "departing_at": "2026-01-15T10:00:00Z",
              "arriving_at": "2026-01-15T22:00:00Z",
              "marketing_carrier": { "code": "BA", "name": "British Airways" },
              "operating_carrier": { "code": "BA", "name": "British Airways" },
              "flight_number": "123",
              "aircraft": { "code": "777", "name": "Boeing 777" },
              "cabin_class": "economy",
              "cabin_class_marketing_name": "Economy",
              "fare_basis_code": "YOW",
              "baggage": {
                "carry_on": { "included": true, "weight_kg": 10 },
                "checked": { "included": false, "weight_kg": 23, "chargeable": true }
              }
            }
          ]
        }
      ]
    }
  ],
  "meta": { ... }
}
```

---

## Supported Cabin Classes

| Duffel Value | Our Domain |
|--------------|------------|
| `economy` | `economy` |
| `premium_economy` | `premium` |
| `business` | `business` |
| `first` | `first` |

---

## Provider Attribution

Required in UI:
> "Flights provided by Duffel"

---

## Offer Timestamp Semantics

| Field | Meaning |
|-------|---------|
| `searchedAt` | When we executed the search |
| `expires_at` (Duffel) | When offer expires (typically 24-48h) |
| `freshness` (our domain) | When we fetched the offer |

---

## Caching Strategy

| Operation | TTL | Rationale |
|-----------|-----|-----------|
| Search results | **None** | Offers expire quickly (24-48h); always fresh search |
| Offer by ID | **None** | Offer may expire; always fresh fetch |
| Airport/airline data | 24h | Static reference data |

**No caching of offers** — they expire and pricing changes. Airport/airline reference data cached 24h.

---

## Authentication

| Aspect | Details |
|--------|---------|
| **Method** | Bearer token (API key) |
| **Header** | `Authorization: Bearer <DUFFEL_API_TOKEN>` |
| **Sandbox Token** | `duffel_test_...` (starts with `duffel_test_`) |
| **Production Token** | `duffel_live_...` |
| **Scope** | Server-only; never exposed to client |

---

## Timeout and Retry Policy

| Failure Type | Retry | Max Retries | Backoff |
|--------------|-------|-------------|---------|
| Network timeout | ✅ | 2 | 500ms, 1000ms |
| 5xx server error | ✅ | 2 | 500ms, 1000ms |
| 429 rate limit | ✅ | 1 | 2000ms (respect `Retry-After`) |
| 401/403 auth error | ❌ | 0 | — |
| 400 bad request | ❌ | 0 | — |
| 404 not found | ❌ | 0 | — |
| Malformed response | ❌ | 0 | — |

**Timeouts**: Connect 5s, Response 30s (Duffel searches can take time), Total 45s

---

## Rate-Limit Behavior

| Endpoint | Limit | Window | Enforcement |
|----------|-------|--------|-------------|
| Create offer request | 30/min | Per account | Duffel-enforced |
| List offers | 60/min | Per account | Duffel-enforced |
| Get offer by ID | 120/min | Per account | Duffel-enforced |

**Client-side protection**: Token bucket (30 req/min per user)

---

## Demo Fallback Behavior

| Trigger | Behavior |
|---------|----------|
| `FLIGHT_PROVIDER=demo` | Always demo |
| `DUFFEL_API_TOKEN` not set | Log warning, fallback to demo |
| Authentication failure | Log error, fallback to demo |
| 429/5xx transient | Retry, then fallback to demo |
| 401/403 auth error | Log error, fallback to demo |
| Malformed response | Log error, fallback to demo |

**UI Indicators**:
- Badge: "Demo flights" / "Live flights"
- Toast: "Using demo flights (live provider unavailable)"

---

## Environment Variables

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

## Security and Privacy Considerations

| Aspect | Implementation |
|--------|----------------|
| **API Keys** | Server-only env var (`DUFFEL_API_TOKEN`); never in client bundle |
| **Request Privacy** | Only search params sent; no PII |
| **Response Caching** | No long-term caching of offers; airport data cached 24h |
| **Client Exposure** | Provider URLs/tokens never exposed to browser |
| **Logging** | Redact tokens, full passenger data, payment info |
| **PII** | No passenger PII sent to Duffel in search; only counts |

---

## Test Strategy

### Unit Tests (Vitest)

| Test | Description |
|------|-------------|
| Valid Duffel response parsing | Normalize offer to domain model |
| Malformed response | Handle missing/invalid fields |
| Invalid dates | Reject past dates, invalid formats |
| Invalid airport codes | Validate IATA codes |
| Unsupported cabin | Map unsupported to nearest |
| Missing credentials | Fallback to demo |
| Authentication failure | Fallback to demo with warning |
| Timeout | Respect timeout, retry transient |
| 429 rate limit | Respect Retry-After |
| Provider 5xx | Retry on server errors |
| Expired offer | Return 410/404 from getById |
| Empty results | Return empty offers array |
| Demo fallback | Seamless fallback when provider unavailable |
| Secret not exposed | Verify no tokens in client bundle |
| Save-to-trip behavior | Duplicate prevention by reference |

### Integration Tests

| Test | Description |
|------|-------------|
| End-to-end search | JFK→LHR with live provider |
| Round-trip search | With return date |
| Multi-passenger | Multiple adults/children |
| Cabin class selection | All 4 cabin classes |
| Offer by ID | Fetch single offer |
| Expired offer | Handle 410 Gone |
| Empty results | Valid search, no flights |
| Error fallback | Live→demo fallback chain |
| Save-to-trip | Duplicate prevention by reference |

### Playwright E2E Tests

| Test | Description |
|------|-------------|
| Demo flight search | Page loads, demo results |
| Live provider search | Mock Duffel responses |
| Loading state | Skeleton loaders |
| No results | "No flights found" state |
| Error fallback | Provider error → demo notice |
| Expired offer | 410 handling on deep link |
| Save to trip | Duplicate prevention |
| Compare mode | Select up to 3 |
| Mobile layout | 375px responsive |
| Accessibility | Labels, keyboard nav |

---

## Implementation Checklist

- [ ] Create design doc (this file)
- [ ] Create Duffel provider adapter (`src/lib/providers/duffel.ts`)
- [ ] Add Zod schemas for Duffel responses
- [ ] Add retry/timeout logic
- [ ] Add error handling (429, 401, 5xx, malformed)
- [ ] Add demo fallback
- [ ] Update factory to select provider
- [ ] Update flight search page UI (live/demo badges)
- [ ] Update FlightCard for live offer indicators
- [ ] Add unit tests
- [ ] Add integration tests
- [ ] Add Playwright E2E tests
- [ ] Update `.env.example`
- [ ] Update README.md
- [ ] Create QA report
- [ ] Run full CI pipeline

---

## Rollback Plan

```bash
# Disable real provider
vercel env add FLIGHT_PROVIDER demo

# Verify demo mode works
curl -f https://span.app/search/flights
```

---

## File Reference

| File | Purpose |
|------|---------|
| `src/lib/providers/duffel.ts` | Duffel provider implementation |
| `src/lib/providers/factory.ts` | Provider factory |
| `src/lib/domain/flight.ts` | Domain types (existing) |
| `src/components/travel/FlightCard.tsx` | Flight display (existing) |
| `src/app/search/flights/page.tsx` | Search page (existing) |
| `src/app/api/trips/[id]/saved-items/route.ts` | Save to trip (existing) |