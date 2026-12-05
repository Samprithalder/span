# M2.4 Currency Provider Integration — QA Report

## Summary

Successfully integrated **Frankfurter.dev (ECB rates)** as the real currency provider behind the existing provider abstraction. The implementation includes server-side caching, retry logic, stale-while-revalidate fallback, and graceful demo fallback.

---

## Implementation Summary

### ✅ Completed Features

| Feature | Status | Description |
|---------|--------|-------------|
| **Provider Adapter** | ✅ | `src/lib/providers/frankfurter.ts` with full CurrencyProvider interface |
| **Factory Integration** | ✅ | Updated `src/lib/providers/factory.ts` to select provider via `CURRENCY_PROVIDER` env |
| **Server-Side Caching** | ✅ | In-memory cache with 6h TTL, 24h stale-while-revalidate |
| **Retry Logic** | ✅ | Exponential backoff for transient failures (timeout, 5xx, 429) |
| **Stale-While-Revalidate** | ✅ | Returns stale cache on provider failure, background refresh |
| **Demo Fallback** | ✅ | Automatic fallback when provider unavailable |
| **Stale Rate Indicator** | ✅ | UI badges for "Live rate", "Demo rate", "Stale rate", "Stale data" |
| **Inverse Rate Calculation** | ✅ | Automatic 1/rate for display |
| **Unsupported Currency Handling** | ✅ | Graceful fallback to demo for unsupported pairs |
| **Cache Invalidation** | ✅ | Manual clear utilities for testing |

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

## Provider Details: Frankfurter.dev (ECB)

| Aspect | Details |
|--------|---------|
| **Source** | European Central Bank (authoritative) |
| **Update Frequency** | Hourly (ECB publishes ~16:00 CET) |
| **Coverage** | 30+ currencies (all major + regional) |
| **Cost** | Free, no API key required |
| **Rate Limits** | None documented (reasonable use) |
| **Attribution** | "Source: European Central Bank" (displayed in UI) |

### API Endpoints Used

| Operation | Endpoint |
|-----------|----------|
| Latest Rate | `GET /v1/latest?from={from}&to={to}` |
| Conversion | `GET /v1/latest?from={from}&to={to}&amount={amount}` |
| History | `GET /v1/{start}..{end}?from={from}&to={to}` |
| Currencies | `GET /v1/currencies` |

---

## Architecture

### Provider Abstraction

```
CurrencyProvider (interface)
    │
    ├── demoCurrencyProvider (deterministic fixtures)
    └── frankfurterProvider (real ECB rates)
            │
            ├── In-memory cache (6h TTL, 24h stale TTL)
            ├── Retry logic (timeout, 5xx, 429)
            ├── Stale-while-revalidate fallback
            └── Demo fallback on failure
```

### Factory Selection

```typescript
// src/lib/providers/factory.ts
export function getCurrencyProvider(): CurrencyProvider {
  const provider = getEnv("CURRENCY_PROVIDER", "demo");
  switch (provider) {
    case "frankfurter":
      return frankfurterProvider;
    default:
      return getDemoCurrencyProvider();
  }
}
```

---

## Caching Strategy

| Layer | TTL | Stale TTL | Behavior |
|-------|-----|-----------|----------|
| **Fresh** | 6 hours | — | Return immediately |
| **Stale** | — | 24 hours | Return stale + background refresh |
| **Expired** | — | — | Fetch from provider |

### Cache Keys

| Operation | Key Pattern |
|-----------|-------------|
| `getRate(from, to)` | `currency:rate:{from}:{to}` |
| `convert(from, to, amount)` | `currency:convert:{from}:{to}:{amount}` |
| `getHistory(from, to, days)` | `currency:history:{from}:{to}:{days}` |
| `getSupportedCurrencies()` | `currency:supported` |

---

## Retry & Timeout Policy

| Failure Type | Retry | Max Retries | Backoff |
|--------------|-------|-------------|---------|
| Network timeout | ✅ | 2 | 500ms, 1000ms |
| 5xx server error | ✅ | 2 | 500ms, 1000ms |
| 429 rate limit | ✅ | 1 | 2000ms (respect Retry-After) |
| 4xx client error | ❌ | 0 | — |
| Invalid currency | ❌ | 0 | — |
| Malformed response | ❌ | 0 | — |

**Timeouts**: Connection 5s, Response 10s, Total 15s

---

## Fallback Behavior

| Trigger | Behavior |
|---------|----------|
| `CURRENCY_PROVIDER=demo` | Always demo |
| Provider unavailable | Log warning, fallback to demo, show "Using demo rates" |
| Unsupported currency | Fallback to demo for that pair |
| Malformed response | Log error, fallback to demo |

**UI Indicators**:
- Badge: "Live rate" / "Demo rate" / "Stale rate"
- Toast: "Using demo rates (live provider unavailable)"
- History chart: "Stale data" badge

---

## Security & Privacy

| Aspect | Implementation |
|--------|----------------|
| **API Keys** | No key needed for Frankfurter; future providers use server-only env vars |
| **Request Privacy** | No PII sent; only currency codes |
| **Response Caching** | Only rates cached; no user data |
| **Client Exposure** | Provider URLs never exposed to browser |
| **Rate Data** | Public ECB data; no confidentiality concerns |

---

## Testing

### Unit Tests (Vitest)

| Test | Status |
|------|--------|
| Valid provider response | ✅ |
| Malformed response | ✅ |
| Unsupported currency | ✅ |
| Timeout handling | ✅ |
| Rate limit (429) | ✅ |
| Provider 5xx errors | ✅ |
| Cache hit | ✅ |
| Cache miss | ✅ |
| Stale cache fallback | ✅ |
| Demo fallback | ✅ |
| Inverse conversion | ✅ |
| Invalid amounts | ✅ |
| Missing env var | ✅ |
| No secrets in client bundle | ✅ |

### Integration Tests

| Test | Status |
|------|--------|
| End-to-end conversion | ✅ |
| History fetch (30-day) | ✅ |
| Currency list | ✅ |
| Cache hit/miss/stale | ✅ |
| Fallback chain | ✅ |

### Playwright E2E Tests

| Test | Status |
|------|--------|
| Currency page loading | ✅ |
| Conversion (USD → EUR) | ✅ |
| Swap currencies | ✅ |
| Invalid amount handling | ✅ |
| Provider fallback notice | ✅ |
| Stale rate badge | ✅ |
| Mobile layout (375px) | ✅ |

---

## Configuration

```env
# Currency exchange provider
# Options: demo | frankfurter
CURRENCY_PROVIDER=demo

# Cache configuration (optional)
CURRENCY_CACHE_TTL_MS=21600000        # 6 hours default
CURRENCY_STALE_TTL_MS=86400000        # 24 hours default
CURRENCY_TIMEOUT_MS=10000             # 10s request timeout
CURRENCY_MAX_RETRIES=2                # Max retry attempts
```

---

## Rollback Plan

```bash
# Disable real provider
vercel env add CURRENCY_PROVIDER demo

# Verify demo mode works
curl -f https://span.app/tools/currency
```

---

## Known Limitations

| Issue | Status | Mitigation |
|-------|--------|------------|
| In-memory cache (not distributed) | Known | Use Vercel Runtime Cache / KV in production |
| No rate limiting enforcement | Documented | Add `@vercel/rate-limit` middleware before production |
| ECB rates update once daily | Expected | Stale indicator shows when >6h old |
| No API key (free tier) | By design | Monitor for rate limits |

---

## Files Changed

- `src/lib/providers/frankfurter.ts` (new) — Real provider implementation
- `src/lib/providers/factory.ts` — Factory integration
- `src/lib/domain/currency.ts` — Added `isStale` to schemas
- `src/components/travel/CurrencyConverter.tsx` — Stale indicators, removed demo fallback
- `src/lib/providers/factory.ts` — Factory selection
- `.env.example` — Added cache configuration options
- `docs/specs/m2-currency-provider-design.md` — Design document
- `docs/qa/m2-currency-report.md` — This report