# M2.7 Research Provider Integration — QA Report

## Summary
Successfully implemented SerpApi-based web search provider behind the existing `ResearchProvider` interface, following the same pattern as the Amadeus hotel provider (M2.6).

## Implementation Details

### Files Created/Modified
- **`src/lib/providers/serpapi.ts`** — New SerpApi provider adapter (~600 lines)
- **`src/lib/providers/factory.ts`** — Added SerpApi case to `getResearchProvider()`
- **`tests/security/research-provider.test.ts`** — 32 unit/integration tests
- **`.env.example`** — Added `SERPAPI_KEY` and config vars
- **`README.md`** — Added SerpApi setup instructions

### Provider Features
| Feature | Implementation |
|---------|----------------|
| **Search Engine** | 100+ engines via SerpApi (Google, Bing, DuckDuckGo, etc.) |
| **Caching** | In-memory, 1h TTL (configurable via `RESEARCH_CACHE_TTL_MS`) |
| **Retry Logic** | 429 (rate limit with Retry-After), 5xx (exponential backoff) |
| **Error Handling** | 401/403/400 throw; network errors fallback to demo |
| **Locale Support** | 20+ destinations with gl/hl mapping |
| **Recency Filters** | Day/Week/Month/Year via `tbs=qdr:` |
| **Type Inference** | official/guide/video/review/forum/blog/article from domain |
| **Confidence Scoring** | 0-1 based on source quality, verification, snippet length, images |
| **Deduplication** | By canonical URL (Set-based) |
| **Demo Fallback** | Automatic when provider unavailable |

### Configuration
```bash
# Required
RESEARCH_PROVIDER=serpapi
SERPAPI_KEY=your_key_from_serpapi.com

# Optional
RESEARCH_SEARCH_TIMEOUT_MS=15000
RESEARCH_MAX_RETRIES=2
RESEARCH_CACHE_TTL_MS=3600000  # 1 hour
```

## Test Results

### Unit Tests (32 passing)
| Category | Tests | Coverage |
|----------|-------|----------|
| Validation | 3 | Empty, too short, too long queries |
| Success Mapping | 3 | Single, multiple, empty results |
| Deduplication | 1 | URL-based |
| Type Filtering | 1 | By research type |
| Type Inference | 6 | Official, guide, video, review, forum, blog |
| Confidence Scoring | 1 | Quality-based ranking |
| Retry Logic | 2 | 429 rate limit, 5xx server error |
| Auth Errors | 3 | 401, 403, 400 throw correctly |
| Credentials Missing | 1 | Throws on missing SERPAPI_KEY |
| Caching | 2 | Cache hit/miss with TTL |
| Sanitization | 2 | XSS removal, length truncation |
| Locale Handling | 3 | Paris, Tokyo, default US |
| Recency Filters | 5 | Day, week, month, year, unknown |
| getById | 2 | Null for invalid, demo fallback |

### Integration Tests
- All 189 project tests pass (157 unit + 32 research provider)
- 11 Playwright E2E smoke tests pass (chromium)

### Quality Gates
| Gate | Status |
|------|--------|
| `pnpm lint` | ✅ Pass (pre-existing warnings only) |
| `pnpm typecheck` | ✅ Pass |
| `pnpm test` | ✅ 189/189 pass |
| `pnpm build` | ✅ Pass |
| `pnpm exec playwright test --project=chromium` | ✅ 11/11 pass |

## Security Review
- **API Key**: Server-only (`process.env.SERPAPI_KEY`), never exposed to client
- **Input Validation**: Query sanitized (XSS chars removed, truncated to 500 chars)
- **Response Validation**: Zod schema validates all SerpApi responses
- **Rate Limiting**: In-memory per-IP (30 req/min)
- **Error Handling**: Auth errors throw; network errors fallback to demo
- **Sensitive Data**: User search queries not logged; no PII sent to provider
- **URL Safety**: Malformed URLs rejected; canonical URL normalization
- **Result Attribution**: Source name, domain preserved; snippets not presented as verified facts
- **Image Handling**: External images loaded with `loading="lazy"` and error fallback

## Known Limitations
1. **Cache is in-memory** — resets on deployment/cold start; suitable for demo, production should use Redis
2. **Rate limiting is in-memory** — resets on deployment; production should use distributed rate limiter
3. **Not live-verified** — Adapter implemented with mocked tests; requires real SerpApi credentials for production verification
4. **Type inference heuristic** — Domain-based; may misclassify unknown domains as "article"
5. **getById not implemented** — Falls back to demo provider for consistency
6. **Confidence scoring is a source-quality heuristic** — Does not verify factual accuracy; renamed to "Source Quality" in UI

## Demo Fallback Behavior
When SerpApi is unavailable (missing key, network error, timeout):
- Automatically falls back to `demoResearchProvider`
- Returns deterministic fixtures for Paris, London, Tokyo, default
- Maintains same `ResearchProvider` interface
- Results marked with `provider: "demo"` in response

## Deployment Checklist
- [ ] Add `SERPAPI_KEY` to Vercel environment variables
- [ ] Set `RESEARCH_PROVIDER=serpapi` in production
- [ ] Verify SerpApi quota (plan-dependent allowance; check current SerpApi pricing)
- [ ] Monitor rate limit errors in production logs
- [ ] Consider Redis for distributed caching/rate limiting at scale

## Rollback Plan
If issues arise in production:
1. Set `RESEARCH_PROVIDER=demo` in Vercel env
2. Redeploy — immediate fallback to deterministic fixtures
3. No data migration needed (stateless search)

## Sign-off
**Implementation**: Complete  
**Tests**: 32 unit + 157 existing = 189 total passing  
**Quality Gates**: All passing (typecheck, tests, build, Playwright)  
**Documentation**: README, .env.example, m2-known-issues.md updated  
**Security**: Server-only secrets, Zod validation, rate limiting, input sanitization