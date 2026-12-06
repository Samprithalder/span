# Provider Data Handling — Security & Privacy

This document summarizes how each external provider integration handles user data, what data is sent to providers, and what is stored locally.

---

## General Principles

| Principle | Implementation |
|-----------|----------------|
| **Minimize data sent** | Only essential search parameters sent to providers |
| **No PII to providers** | User IDs, emails, IPs never forwarded |
| **Server-only secrets** | API keys only in `process.env`, never in client bundles |
| **User control** | Users choose what to save; demo mode requires no auth |
| **Audit trail** | Errors logged without sensitive data |

---

## Provider: SerpApi (Web Research)

### Data Sent to Provider
| Data | Sent? | Details |
|------|-------|---------|
| Search query | ✅ | Sanitized, max 500 chars |
| Destination (for locale) | ✅ | City name → country/language code |
| Recency filter | ✅ | `tbs=qdr:d/w/m/y` |
| Safe search | ✅ | `safe=active` (strict) |
| User ID / Email / IP | ❌ | Never |
| Session cookies | ❌ | Server-to-server only |

### Data Received from Provider
| Data | Stored? | Details |
|------|---------|---------|
| Title, URL, snippet | ✅ | In memory cache (1h TTL) |
| Source name, domain | ✅ | For attribution |
| Thumbnail URL | ✅ | Lazy-loaded, error fallback |
| Position, rich snippets | ❌ | Used for sorting only |

### Data Stored in Database (User-Saved Research)
| Field | Stored? | Notes |
|-------|---------|-------|
| Title, URL | ✅ | Canonical URL |
| Source, domain | ✅ | Attribution |
| Snippet | ✅ | Provider snippet only |
| Type (guide, video, etc.) | ✅ | Inferred heuristic |
| Retrieved timestamp | ✅ | When fetched |
| Image URL | ✅ | External reference |
| Author, reading time | ✅ | Metadata |
| Source quality score | ✅ | Heuristic, not factual verification |
| Full article content | ❌ | Never stored |

### Caching Behavior
| Aspect | Implementation |
|--------|----------------|
| **Cache type** | In-memory `Map` |
| **TTL** | 1 hour (configurable `RESEARCH_CACHE_TTL_MS`) |
| **Scope** | Per-process; resets on cold start |
| **Shared across instances** | ❌ No — each serverless instance has own cache |
| **Compliance** | SerpApi permits short-term caching; TTL ≤ provider cache |

### Rate Limiting
| Aspect | Implementation |
|--------|----------------|
| **Algorithm** | Token bucket (30 req/min per IP) |
| **Storage** | In-memory `Map` |
| **Scope** | Per-process; resets on deployment |
| **Provider limits** | Respects `Retry-After` on 429 |

### Error Handling & Fallback
| Trigger | Behavior |
|---------|----------|
| Missing `SERPAPI_KEY` | Fallback to demo; log warning |
| 401/403 auth error | Fallback to demo; log error |
| 429 rate limit | Retry with `Retry-After`; then fallback |
| 5xx server error | Retry (exponential backoff); then fallback |
| Timeout (15s default) | Retry; then fallback |
| Malformed response | Fallback to demo; log error |

### UI Indicators
- Badge: "Demo research" / "Live research"
- Toast: "Using demo research (live provider unavailable)"
- Source quality bar: Labeled "Source Quality" (not "Confidence")

---

## Provider: Duffel (Flights)

### Data Sent
| Data | Sent? |
|------|-------|
| Origin, destination, dates | ✅ |
| Passengers, cabin class | ✅ |
| User ID / Email / IP | ❌ |

### Data Received
| Data | Cached? |
|------|---------|
| Flight offers | ❌ No caching (offers expire 24-48h) |
| Pricing, availability | ❌ Real-time only |

### Database Storage
- User-saved flights: reference, deep link, pricing snapshot at save time
- No offer caching; always fetch fresh on search

---

## Provider: Amadeus (Stays)

### Data Sent
| Data | Sent? |
|------|-------|
| City code, dates, guests | ✅ |
| OAuth token (server-only) | ✅ |
| User ID / Email / IP | ❌ |

### Data Received
| Data | Cached? |
|------|---------|
| Hotel offers, availability | ❌ No caching (prices change rapidly) |
| Images, amenities | ❌ |

### Database Storage
- User-saved stays: property reference, room details, pricing at save time
- No availability caching

---

## Provider: Frankfurter.dev (Currency)

### Data Sent
| Data | Sent? |
|------|-------|
| Base currency, target currencies | ✅ |
| User ID / Email / IP | ❌ |

### Data Received
| Data | Cached? |
|------|---------|
| Exchange rates | ✅ 6h TTL (stale-while-revalidate 24h) |
| Metadata | ✅ |

### Database Storage
- No currency data stored in DB; all from cache

---

## Compliance Notes

| Regulation | Status |
|------------|--------|
| GDPR | No personal data sent to providers |
| CCPA | No sale of personal information |
| ePrivacy | No tracking cookies from providers |
| SerpApi Terms | Short-term caching permitted; attribution displayed |

---

## Rollback Procedures

| Provider | Rollback |
|----------|----------|
| SerpApi | `RESEARCH_PROVIDER=demo` → redeploy |
| Duffel | `FLIGHT_PROVIDER=demo` → redeploy |
| Amadeus | `STAY_PROVIDER=demo` → redeploy |
| Frankfurter | `CURRENCY_PROVIDER=demo` → redeploy |

All rollbacks are instant (environment variable change + deploy), no data migration needed.

---

## Audit Checklist (Per Deployment)

- [ ] No API keys in client bundle (`grep -r "SERPAPI_KEY\|DUFFEL\|AMADEUS" .next/`)
- [ ] No user PII in provider request logs
- [ ] Demo badges visible on all provider UIs
- [ ] Source attribution displayed (SerpApi, Amadeus, Duffel)
- [ ] Rate limiting active on all provider endpoints
- [ ] Error messages don't leak internal details