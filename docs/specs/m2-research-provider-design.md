# M2.7 Research Provider Integration Design

## Overview

Integrate a real web search provider behind the existing `ResearchProvider` abstraction. The provider should offer destination-aware travel search with support for guides, articles, videos, official sources, forums, and reviews.

---

## Provider Options Considered

| Provider | Access Model | Sandbox/Free Tier | Coverage | Pricing | Rate Limits | Status |
|----------|--------------|-------------------|----------|---------|-------------|--------|
| **SerpApi** | Self-service signup | ✅ Plan-dependent free tier | Google, Bing, Baidu, DuckDuckGo | Pay-per-search (plan-dependent) | Up to 100 req/min | **Recommended** |
| **Brave Search API** | Self-service signup | ✅ 2000 req/mo free | Independent index + Bing | $3/1000 req | 1 req/sec (free), 50/sec (paid) | Alternative |
| **Google Custom Search (CSE)** | Google Cloud project | ✅ 100/day free | Google index only | $5/1000 queries | 100 queries/sec | Limited (Google-only) |
| **Bing Web Search API** | Azure Marketplace | ❌ No free tier (trial only) | Bing index | $3/1000 transactions | 1000/sec | Enterprise |
| **DuckDuckGo HTML** | No official API | ✅ Free (scraping) | DuckDuckGo index | Free (rate limited) | Strict rate limits | Not recommended |
| **Exa AI Search** | Self-service | ✅ Free tier | AI-powered, high-quality | $10/1000 searches | 100 req/min | Emerging |

### Selected Provider: **SerpApi**

**Why SerpApi?**
- ✅ Mature, well-documented API with 10+ years in production
- ✅ Free tier (100 searches/month) for development
- ✅ Multiple search engines (Google, Bing, Baidu, DuckDuckGo, YouTube, etc.)
- ✅ Rich result metadata (title, snippet, link, position, thumbnail, rich snippets)
- ✅ Location-aware search with `gl` (country) and `hl` (language) parameters
- ✅ Recency filtering (`tbs=qdr:d/w/m/y`)
- ✅ Safe search controls
- ✅ Structured data for rich results (reviews, events, products, etc.)
- ✅ Pagination support
- ✅ Well-documented with OpenAPI spec and SDKs
- ✅ Used by 1000+ companies in production

**Trade-offs:**
- Pay-per-search in production ($0.01/search, volume discounts available)
- Not a crawler - relies on search engine indexes
- Rate limits: 100 req/min on free tier, higher on paid plans
- Results may include ads/promoted content
- No official TypeScript SDK (but REST is simple)

---

## Official Documentation

- **SerpApi Documentation**: https://serpapi.com/documentation
- **API Reference**: https://serpapi.com/search-api
- **Parameters Reference**: https://serpapi.com/search-api#api-parameters
- **Response Format**: https://serpapi.com/response-format
- **Account Dashboard**: https://serpapi.com/dashboard

---

## Authentication

| Aspect | Details |
|--------|---------|
| **Method** | API Key (query parameter `api_key`) |
| **Header** | None (key in query string) |
| **Scope** | Server-only; never exposed to client |
| **Credentials** | `SERPAPI_KEY` (from https://serpapi.com/dashboard) |
| **Test Key** | `demo` (limited functionality) or free tier key |

```env
# Research provider
# Options: demo | serpapi | brave
RESEARCH_PROVIDER=demo

# SerpApi Web Search
# Get API key at https://serpapi.com (plan-dependent free tier; check https://serpapi.com/pricing)
SERPAPI_KEY=

# Optional cache/timeout config
RESEARCH_SEARCH_TIMEOUT_MS=15000        # 15s total timeout
RESEARCH_MAX_RETRIES=2                  # Max retry attempts
RESEARCH_CACHE_TTL_MS=3600000           # 1h cache for search results (optional)
```

---

## API Endpoints & Response Shapes

### 1. Web Search (Google)

**Endpoint**: `GET https://serpapi.com/search`

**Request Parameters**:
```
GET https://serpapi.com/search?
  q=best+restaurants+in+paris&
  engine=google&
  gl=fr&
  hl=fr&
  num=10&
  tbs=qdr:m&
  safe=active&
  api_key=YOUR_KEY
```

| Parameter | Required | Description |
|-----------|----------|-------------|
| `q` | ✅ | Search query |
| `engine` | ✅ | `google`, `bing`, `duckduckgo`, `baidu`, `youtube`, `duckduckgo` |
| `gl` | | Country code (ISO 3166-1 alpha-2) |
| `hl` | | Language code (ISO 639-1) |
| `num` | | Results per page (default 10, max 100) |
| `tbs` | | Time filter: `qdr:d` (day), `qdr:w` (week), `qdr:m` (month), `qdr:y` (year) |
| `safe` | | `active` (strict), `off` (moderate) |
| `location` | | Location string (alternative to `gl`) |
| `api_key` | ✅ | SerpApi private key |

**Response** (truncated):
```json
{
  "search_metadata": {
    "id": "search_id",
    "status": "Success",
    "json_endpoint": "https://serpapi.com/searches/...",
    "created_at": "2026-01-15 10:30:00 UTC",
    "processed_at": "2026-01-15 10:30:01 UTC",
    "google_url": "https://www.google.com/search?q=...",
    "raw_html_file": "https://serpapi.com/searches/.../raw"
  },
  "search_parameters": {
    "engine": "google",
    "q": "best restaurants in paris",
    "gl": "fr",
    "hl": "fr",
    "num": "10"
  },
  "organic_results": [
    {
      "position": 1,
      "title": "Best Restaurants in Paris - Condé Nast Traveler",
      "link": "https://www.cntraveler.com/...",
      "snippet": "Discover the best restaurants in Paris...",
      "source": "Condé Nast Traveler",
      "domain": "cntraveler.com",
      "cached_page_link": "https://webcache.googleusercontent.com/...",
      "related_pages_link": "https://serpapi.com/related/...",
      "rich_snippet": {
        "top": {
          "extensions": ["4.5 stars", "1,200 reviews", "$$$"]
        }
      },
      "thumbnail": "https://encrypted-tbn0.gstatic.com/images?q=...",
      "sitelinks": {
        "expanded": [
          {"title": "Lunch", "link": "https://..."},
          {"title": "Dinner", "link": "https://..."}
        ]
      }
    }
  ],
  "related_questions": [
    {"question": "What is the best restaurant in Paris?", "snippet": "...", "title": "...", "link": "..."}
  ],
  "related_searches": [
    {"query": "best restaurants in paris 2024", "link": "https://www.google.com/search?q=..."}
  ]
}
```

---

## Request/Response Mapping

### Search Parameters → SerpApi Request

| Our Param | SerpApi Param | Notes |
|-----------|---------------|-------|
| `query` | `q` | Combined with destination if provided |
| `destination` | `location` or `gl` | Convert city name to country code |
| `type` | Client-side filter | Not in API (filter post-search) |
| `limit` | `num` | Max 100 |
| `recencyDays` | `tbs` | `qdr:d/w/m/y` |

**Destination → Country Code Mapping**:
- Use existing city code lookup or map common destinations:
  - Paris → `gl=fr&hl=fr`
  - Tokyo → `gl=jp&hl=ja`
  - New York → `gl=us&hl=en`
  - London → `gl=uk&hl=en`

---

### SerpApi Response → Domain Model

```typescript
// Result mapping
{
  id: `serp-${position}-${hash(url)}`,
  title: organicResult.title,
  url: organicResult.link,
  source: organicResult.source || domain,
  domain: new URL(organicResult.link).hostname.replace("www.", ""),
  snippet: organicResult.snippet,
  type: inferType(organicResult), // article, guide, video, official, blog, review
  publishedAt: extractDate(organicResult) || undefined,
  retrievedAt: new Date().toISOString(),
  imageUrl: organicResult.thumbnail || undefined,
  author: extractAuthor(organicResult) || undefined,
  readingTime: estimateReadingTime(organicResult.snippet),
  isVerified: isOfficialSource(organicResult.domain),
  confidence: calculateConfidence(organicResult),
}
```

### Type Inference

| Source/Domain Pattern | Type |
|----------------------|------|
| `*.gov`, `*.official`, tourism boards | `official` |
| `youtube.com`, `vimeo.com` | `video` |
| `tripadvisor.com`, `yelp.com`, `google.com/reviews` | `review` |
| `lonelyplanet.com`, `lonelyplanet.com`, `roughguides.com`, `cntraveler.com`, `nationalgeographic.com` | `guide` |
| `reddit.com`, `tripadvisor.com/forums`, `flyertalk.com` | `forum` |
| `blogspot.com`, `wordpress.com`, `medium.com`, `substack.com` | `blog` |
| Default | `article` |

### Source Quality Scoring (Heuristic)

```typescript
function calculateSourceQuality(result): number {
  let score = 0.5;
  if (result.isVerified) score += 0.2;
  if (["official", "guide"].includes(result.type)) score += 0.1;
  if (result.domain.endsWith(".gov") || result.domain.endsWith(".edu")) score += 0.15;
  if (result.snippet && result.snippet.length > 100) score += 0.05;
  if (result.imageUrl) score += 0.05;
  return Math.min(score, 1.0);
}
```

**Note**: This is a source-quality heuristic based on domain authority, snippet length, and presence of images. It does not verify factual accuracy of the content. Do not present as "confidence" in factual truth.

---

## Domain Model Compatibility

### ResearchResult Schema (existing)
```typescript
{
  id: string,
  title: string,
  url: string,                    // Canonical URL
  source: string,                 // Source name (e.g., "Condé Nast Traveler")
  domain: string,                 // Domain (e.g., "cntraveler.com")
  snippet: string,                // Description/snippet
  type: "article" | "guide" | "forum" | "video" | "official" | "blog" | "review",
  publishedAt: string (optional), // ISO datetime
  retrievedAt: string,            // ISO datetime (when we fetched)
  imageUrl: string (optional),    // Thumbnail URL
  author: string (optional),
  readingTime: number (optional), // minutes
  isVerified: boolean,            // Official/trusted source
  confidence: number,             // 0-1 confidence score
}
```

### ResearchSearchParams Schema (existing)
```typescript
{
  query: string,                    // Search query (min 2 chars)
  destination: string (optional),   // City/country
  type: "all" | "article" | "guide" | "forum" | "video" | "official" | "blog" | "review",
  limit: number (1-50, default 10),
  recencyDays: number (optional),   // Filter by recency
}
```

---

## Source Attribution

**Required in UI:**
- Source name (e.g., "Condé Nast Traveler")
- Domain (e.g., "cntraveler.com")
- "Powered by SerpApi" (if required by SerpApi terms)

---

## Query Sanitization

```typescript
function sanitizeQuery(query: string): string {
  return query
    .trim()
    .replace(/[<>]/g, "")           // Remove HTML brackets
    .replace(/[|&;]/g, " ")         // Remove command injection chars
    .replace(/\s+/g, " ")           // Normalize whitespace
    .slice(0, 500);                 // Max length
}

function validateQuery(query: string): boolean {
  return query.length >= 2 && query.length <= 500;
}
```

---

## Safe Search Policy

| Setting | Value |
|---------|-------|
| Default | `safe=active` (strict) |
| Override | User preference (future) |
| Provider param | `safe=active` (SerpApi Google) |

---

## Result Freshness

| Aspect | Details |
|--------|---------|
| **Provider cache TTL** | SerpApi caches ~1-2 hours |
| **Our cache policy** | **1 hour TTL** (configurable via `RESEARCH_CACHE_TTL_MS`) |
| **Recency filter** | `tbs=qdr:d/w/m/y` (day/week/month/year) |
| **Recency param** | `recencyDays` in search params |

---

## Caching Policy

| Operation | TTL | Rationale |
|-----------|-----|-----------|
| Search results | 1 hour (configurable) | Balance freshness vs cost |
| Single result by ID | N/A | Not cached (use search) |
| Images | 24 hours | Static assets |

**No caching of personalized/sensitive queries** (queries with PII, medical, financial terms).

---

## Rate Limits

| Tier | Limit | Window |
|-------|-------|--------|
| Free tier | Plan-dependent | Month |
| Free tier | Up to 100 requests/minute | Minute |
| Paid tiers | Plan-dependent | Month |

**Client-side protection**: Token bucket (30 req/min per user)

**Note**: Check current SerpApi pricing and rate limits at https://serpapi.com/pricing

---

## Demo Fallback Behavior

| Trigger | Behavior |
|---------|----------|
| `RESEARCH_PROVIDER=demo` | Always demo |
| `SERPAPI_KEY` not set | Log warning, fallback to demo |
| Authentication failure | Log error, fallback to demo |
| 429/5xx transient | Retry, then fallback to demo |
| 401/403 auth error | Log error, fallback to demo |
| Malformed response | Log error, fallback to demo |
| Timeout | Retry, then fallback to demo |

**UI Indicators**:
- Badge: "Demo research" / "Live research"
- Toast: "Using demo research (live provider unavailable)"

---

## Environment Variables

```env
# Research provider
# Options: demo | serpapi | brave
RESEARCH_PROVIDER=demo

# SerpApi Web Search
# Get API key at https://serpapi.com (plan-dependent free tier; check https://serpapi.com/pricing)
SERPAPI_KEY=

# Optional cache/timeout config
RESEARCH_SEARCH_TIMEOUT_MS=15000        # 15s total timeout
RESEARCH_MAX_RETRIES=2                  # Max retry attempts
RESEARCH_CACHE_TTL_MS=3600000           # 1h cache for search results (optional)
```

---

## Privacy Considerations

| Aspect | Implementation |
|--------|----------------|
| **Query logging** | Only search params sent; no PII |
| **User data** | No user identifiers sent to SerpApi |
| **IP forwarding** | Not forwarded (server-to-server) |
| **Query storage** | Local history in localStorage only |
| **Saved items** | User-controlled, encrypted in DB |

---

## Content Safety

| Aspect | Implementation |
|--------|----------------|
| **Adult content** | `safe=active` (strict) on SerpApi |
| **Malware/phishing** | SerpApi filters known bad domains |
| **Harmful content** | Client-side type filtering (`type` param) |
| **Medical/legal** | Disclaimer: not professional advice |

---

## Test Strategy

### Unit Tests (Vitest)

| Test | Description |
|------|-------------|
| Valid SerpApi response parsing | Normalize to domain model |
| Malformed response | Handle missing/invalid fields |
| Invalid query | Reject empty/short/long queries |
| Invalid destination | Handle unknown cities |
| Missing credentials | Fallback to demo |
| Auth failure | Fallback to demo |
| Timeout | Respect timeout, retry transient |
| 429 rate limit | Respect Retry-After |
| Provider 5xx | Retry on server errors |
| Empty results | Return empty results array |
| Demo fallback | Seamless fallback |
| Secret not exposed | Verify no tokens in client bundle |
| Save-to-trip behavior | Duplicate prevention by URL |
| Duplicate URL normalization | Canonical URL deduplication |
| Query sanitization | XSS/injection prevention |
| Query length limits | Max 500 chars |
| Source attribution | Domain + source name preserved |
| FetchedAt handling | Timestamp on fetch |
| Safe search | `safe=active` enforced |

### Integration Tests

| Test | Description |
|------|-------------|
| End-to-end search | "best cafes in Tokyo" with live provider |
| Multi-type filters | Filter by type (guide, video, etc.) |
| Recency filter | Last week/month/year |
| Result by ID | Fetch single result |
| Unavailable result | Handle 404 |
| Empty results | Valid search, no results |
| Error fallback | Live→demo fallback chain |
| Save-to-trip | Duplicate prevention by URL |

### Playwright E2E Tests

| Test | Description |
|------|-------------|
| Demo research search | Page loads, demo results |
| Live provider search | Mock SerpApi responses |
| Filters | Type, destination, recency |
| Loading state | Skeleton loaders |
| No results | "No results found" state |
| Error fallback | Provider error → demo notice |
| Save to trip | Duplicate prevention |
| Mobile layout | 375px responsive |
| Accessibility | Labels, keyboard nav |
| Image fallback | Broken image → placeholder |

---

## Implementation Checklist

- [ ] Create design doc (this file)
- [ ] Create SerpApi provider adapter (`src/lib/providers/serpapi.ts`)
- [ ] Add Zod schemas for SerpApi responses
- [ ] Add OAuth/API key management
- [ ] Add city/country code lookup
- [ ] Add retry/timeout logic
- [ ] Add error handling (429, 401, 5xx, malformed)
- [ ] Add demo fallback
- [ ] Update factory to select provider
- [ ] Update research page UI (live/demo badges)
- [ ] Update SourceCard for live indicators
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
# 1. Disable real provider in Vercel environment
vercel env add RESEARCH_PROVIDER demo --environment production

# 2. Trigger a new deployment
vercel --prod

# 3. Test the actual deployment URL
curl -f https://<your-deployment-url>.vercel.app/research

# 4. Confirm UI shows Demo status badge
# 4. Confirm no research-provider requests are made (check network tab)
# 5. Record the deployment URL, commit, and timestamp
```

**Note**: Changing a Vercel environment variable alone is not a completed rollback — a new deployment must be triggered and verified.

---

## File Reference

| File | Purpose |
|------|---------|
| `src/lib/providers/serpapi.ts` | SerpApi provider implementation |
| `src/lib/providers/factory.ts` | Provider factory (updated) |
| `src/lib/domain/research.ts` | Domain types (existing) |
| `src/components/travel/SourceCard.tsx` | Source display (new or existing) |
| `src/app/research/page.tsx` | Search page (existing) |
| `src/app/api/trips/[id]/saved-items/route.ts` | Save to trip (existing) |