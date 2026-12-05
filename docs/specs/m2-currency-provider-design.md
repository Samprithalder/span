# M2.4 Currency Provider Integration Design

## Overview

Integrate **Frankfurter.dev (ECB rates)** as the real currency provider behind the existing provider abstraction. Frankfurter is a free, no-key API that provides European Central Bank exchange rates with hourly updates.

---

## Selected Provider: Frankfurter.dev

### Why Frankfurter.dev?

| Factor | Assessment |
|--------|------------|
| **Cost** | Free, no API key required |
| **Source** | European Central Bank (authoritative) |
| **Update Frequency** | Hourly (ECB publishes at ~16:00 CET) |
| **Coverage** | 30+ currencies (all major + regional) |
| **Reliability** | Stable, long-running service |
| **Attribution** | Required: "Source: European Central Bank" |
| **Rate Limits** | None documented (reasonable use) |
| **SSL** | Yes, HTTPS only |
| **CORS** | Enabled for browser requests |

### Alternative Considered: exchangerate.host

- Also free, no key
- More currencies including crypto
- Less authoritative source (aggregator)
- **Decision**: Frankfurter preferred for authoritative ECB source

---

## API Endpoints & Response Shapes

### 1. Latest Rates

**Endpoint**: `GET https://api.frankfurter.dev/v1/latest`

**Query Parameters**:
- `from` (optional, default: EUR) — Base currency
- `to` (optional) — Comma-separated target currencies
- `amount` (optional) — Amount to convert

**Response**:
```json
{
  "amount": 100.0,
  "base": "USD",
  "date": "2026-12-05",
  "rates": {
    "EUR": 0.9234
  }
}
```

### 2. Historical Rates

**Endpoint**: `GET https://api.frankfurter.dev/v1/{startDate}..{endDate}`

**Query Parameters**:
- `from` (optional, default: EUR)
- `to` (optional) — Comma-separated target currencies

**Response**:
```json
{
  "amount": 1.0,
  "base": "USD",
  "start_date": "2026-11-05",
  "end_date": "2026-12-05",
  "rates": {
    "2026-11-05": { "EUR": 0.9234 },
    "2026-11-06": { "EUR": 0.9241 },
    ...
  }
}
```

### 3. Supported Currencies

**Endpoint**: `GET https://api.frankfurter.dev/v1/currencies`

**Response**:
```json
{
  "USD": "United States Dollar",
  "EUR": "Euro",
  ...
}
```

---

## Supported Currencies

Frankfurter supports ~30 currencies. All major currencies from `MAJOR_CURRENCIES` are supported:

| Code | Name | Supported |
|------|------|-----------|
| USD | US Dollar | ✅ |
| EUR | Euro | ✅ (base) |
| GBP | British Pound | ✅ |
| JPY | Japanese Yen | ✅ |
| CAD | Canadian Dollar | ✅ |
| AUD | Australian Dollar | ✅ |
| CHF | Swiss Franc | ✅ |
| CNY | Chinese Yuan | ✅ |
| INR | Indian Rupee | ✅ |
| SGD | Singapore Dollar | ✅ |
| HKD | Hong Kong Dollar | ✅ |
| NZD | New Zealand Dollar | ✅ |
| SEK | Swedish Krona | ✅ |
| NOK | Norwegian Krone | ✅ |
| KRW | South Korean Won | ✅ |
| MXN | Mexican Peso | ✅ |
| BRL | Brazilian Real | ✅ |
| ZAR | South African Rand | ✅ |
| THB | Thai Baht | ✅ |
| AED | UAE Dirham | ✅ |

**Note**: Some minor currencies may not be supported. Graceful fallback to demo.

---

## Provider Attribution

Required attribution per Frankfurter.dev terms:
> "Source: European Central Bank"

Implementation:
- Display in currency page footer
- Include in conversion result metadata
- Show in history chart tooltip

---

## Rate Timestamp Semantics

| Field | Meaning | Source |
|-------|---------|--------|
| `timestamp` in `CurrencyRate` | When rate was fetched from provider | `new Date().toISOString()` |
| `date` in API response | ECB publication date (business day) | Frankfurter `date` field |
| `fetchedAt` (internal) | When our server cached the rate | Server timestamp |

**Important**: ECB rates are published once per business day at ~16:00 CET. The same rate applies until next publication.

---

## Caching Strategy

### Server-Side Cache (Runtime Cache)

```typescript
// Cache key: "currency:{from}:{to}"
// TTL: 6 hours (covers multiple ECB publication cycles)
// Stale-while-revalidate: 24 hours (fallback if provider down)
```

### Cache Behavior

| Scenario | Behavior |
|----------|----------|
| Cache hit (fresh) | Return cached rate immediately |
| Cache hit (stale) | Return stale rate, trigger background refresh |
| Cache miss | Fetch from provider, cache result |
| Provider error (cache exists) | Return stale cache, log warning |
| Provider error (no cache) | Fallback to demo provider |

### Cache Keys

| Operation | Cache Key |
|-----------|-----------|
| `getRate(from, to)` | `currency:rate:{from}:{to}` |
| `convert(from, to, amount)` | `currency:convert:{from}:{to}:{amount}` |
| `getHistory(from, to, days)` | `currency:history:{from}:{to}:{days}` |
| `getSupportedCurrencies()` | `currency:supported` |

---

## Timeout and Retry Policy

| Failure Type | Retry | Max Retries | Backoff |
|--------------|-------|-------------|---------|
| Network timeout | ✅ | 2 | 500ms, 1000ms |
| 5xx server error | ✅ | 2 | 500ms, 1000ms |
| 429 rate limit | ✅ | 1 | 2000ms (respect Retry-After) |
| 4xx client error | ❌ | 0 | — |
| Invalid currency | ❌ | 0 | — |
| Malformed response | ❌ | 0 | — |

**Timeouts**:
- Connection: 5 seconds
- Response: 10 seconds
- Total: 15 seconds

---

## Rate-Limit Behavior

Frankfurter has no documented rate limits. We implement conservative client-side limits:

| Operation | Limit | Window |
|-----------|-------|--------|
| `getRate` / `convert` | 30 req/min | Per user (via middleware) |
| `getHistory` | 10 req/min | Per user |
| `getSupportedCurrencies` | 5 req/min | Per user |

**Enforcement**: In-memory token bucket (dev) / Vercel KV (prod)

---

## Stale-Rate Behavior

| Staleness | Behavior |
|-----------|----------|
| < 6 hours | Fresh — no indicator |
| 6–24 hours | Stale — show "rate may be outdated" badge |
| > 24 hours | Very stale — show warning, prefer demo fallback |

**Implementation**: Compare `fetchedAt` (cache timestamp) with `now`. Show badge in UI when stale.

---

## Demo Fallback Behavior

| Trigger | Behavior |
|---------|----------|
| `CURRENCY_PROVIDER=demo` | Always use demo |
| `CURRENCY_PROVIDER=frankfurter` but provider unavailable | Log warning, fallback to demo, show "Using demo rates" notice |
| Unsupported currency pair | Fallback to demo for that pair |
| Provider returns malformed data | Log error, fallback to demo |

**UI Indicators**:
- Badge: "Demo rate" / "Live rate" / "Stale rate"
- Toast: "Using demo rates (live provider unavailable)"
- History chart: Works with demo data

---

## Environment Variables

```env
# Currency exchange provider
# Options: demo | frankfurter
CURRENCY_PROVIDER=demo

# No API key needed for Frankfurter.dev
# FRANKFURTER_API_KEY= (not needed)

# Cache configuration (optional)
CURRENCY_CACHE_TTL_SECONDS=21600       # 6 hours default
CURRENCY_CACHE_STALE_TTL_SECONDS=86400 # 24 hours default
CURRENCY_TIMEOUT_MS=10000              # 10s request timeout
CURRENCY_MAX_RETRIES=2                 # Max retry attempts
```

---

## Security and Privacy Considerations

| Aspect | Implementation |
|--------|----------------|
| **API Keys** | No key required for Frankfurter; future providers use server-only env vars |
| **Request Privacy** | No PII sent to provider; only currency codes |
| **Response Caching** | Only rates cached; no user data |
| **Client Exposure** | Provider URLs never exposed to browser |
| **Rate Data** | Public ECB data; no confidentiality concerns |
| **CORS** | Server-side proxy prevents CORS issues |

---

## Test Strategy

### Unit Tests (Vitest)

| Test | Description |
|------|-------------|
| `valid provider response` | Parse successful Frankfurter response |
| `malformed response` | Handle missing/invalid fields gracefully |
| `unsupported currency` | Return error, fallback to demo |
| `timeout` | Respect timeout, retry transient failures |
| `rate limit` | Respect 429 with backoff |
| `provider 5xx` | Retry on server errors |
| `cache hit` | Return cached value without network call |
| `cache miss` | Fetch from provider on miss |
| `stale cache` | Return stale data + background refresh |
| `demo fallback` | Fallback when provider unavailable |
| `inverse conversion` | Verify 1/rate calculation |
| `invalid amounts` | Reject negative/zero amounts |
| `missing env var` | Default to demo when not configured |
| `secret not exposed` | Verify no secrets in client bundle |

### Integration Tests

| Test | Description |
|------|-------------|
| End-to-end conversion | USD → EUR with live provider |
| History fetch | 30-day chart data |
| Currency list | Supported currencies list |
| Cache behavior | Hit/miss/stale scenarios |
| Fallback chain | Live → stale cache → demo |

### Playwright E2E Tests

| Test | Description |
|------|-------------|
| Currency page loading | Page renders without errors |
| Conversion | USD → EUR shows result |
| Swap currencies | Swap button works |
| Invalid amount | Shows error for negative/zero |
| Provider fallback | Shows demo notice when provider down |
| Stale rate notice | Badge appears for old rates |
| Mobile layout | Responsive at 375px |

---

## Implementation Checklist

- [ ] Create design doc (this file)
- [ ] Create server-side provider adapter (`src/lib/providers/frankfurter.ts`)
- [ ] Add caching layer with Vercel Runtime Cache
- [ ] Update factory to use new provider
- [ ] Add retry/timeout logic
- [ ] Add cache invalidation utilities
- [ ] Update CurrencyConverter to show stale/live indicators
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
vercel env add CURRENCY_PROVIDER demo

# Or via dashboard
# Project Settings → Environment Variables → CURRENCY_PROVIDER = demo

# Verify demo mode works
curl -f https://span.app/tools/currency
```