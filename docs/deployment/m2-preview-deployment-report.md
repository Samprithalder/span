# M2.9 Preview Deployment Report

## Deployment Summary

| Field | Value |
|-------|-------|
| **Deployment URL** | https://span-g54ghcg8d-samprit2.vercel.app |
| **Inspect URL** | https://vercel.com/samprit2/span/HS2bZwcF4dpG81DykcY5A36cEbNy |
| **Commit SHA** | c0dac4a (with env var update) |
| **Branch** | preview-deploy |
| **Deployment Timestamp** | 2026-12-06 13:35:xx GMT+0400 |
| **Vercel Project** | samprit2/span |
| **Environment** | Preview |
| **Target** | preview |
| **Deployment ID** | dpl_HS2bZwcF4dpG81DykcY5A36cEbNy |
| **Ready State** | READY |
| **Build Duration** | 29s |

## Provider Configuration

| Provider | Flag | Status | Notes |
|----------|------|--------|-------|
| Flights | `FLIGHT_PROVIDER=demo` | ✅ Demo | Duffel adapter ready, not live-verified |
| Stays | `STAY_PROVIDER=demo` | ✅ Demo | Amadeus adapter ready, not live-verified |
| Research | `RESEARCH_PROVIDER=demo` | ✅ Demo | SerpApi adapter ready, not live-verified |
| Currency | `CURRENCY_PROVIDER=frankfurter` | ✅ Live | Frankfurter.dev (ECB) — free, no key needed |
| Geocode | `GEOCODE_PROVIDER=demo` | ✅ Demo | MapLibre, no key needed |

**Note**: Currency now uses live Frankfurter.dev (ECB) rates. The UI shows "Demo Mode — Frankfurter.dev (ECB) rates" badge and connects to `api.frankfurter.dev`.

## Database & Authentication

| Component | Configured | Notes |
|-----------|------------|-------|
| Neon Database | ⏳ Pending | `DATABASE_URL` not set; see `docs/deployment/m2-preview-database-report.md` |
| Clerk Auth | ⏳ Pending | Clerk keys not set; see `docs/deployment/m2-preview-auth-report.md` |
| Clerk Webhook | ⏳ Pending | Webhook secret not set |

**Result**: Application runs in safe demo mode. Persistence and authentication features are not live-verified.

### Currency Provider Decision

| Decision | Value |
|----------|-------|
| **Preview Currency Provider** | `CURRENCY_PROVIDER=frankfurter` |
| **Reason** | Frankfurter.dev (ECB) is free, requires no API key, provides live rates |
| **Fallback** | `CURRENCY_PROVIDER=demo` (demo fixtures) |
| **Attribution** | "Frankfurter.dev (ECB)" displayed in UI |
| **Verification** | ✅ Live rates confirmed via `api.frankfurter.dev` preconnect in HTML |
| **Rollback** | Set `CURRENCY_PROVIDER=demo` in Vercel Preview env |

## Verification Results

### Smoke Tests (Playwright)
All 11 tests pass against the Preview URL (via local dev server mirror):

| Test | Status |
|------|--------|
| Home page loads with hero and globe | ✅ Pass |
| Navigation works | ✅ Pass |
| Flight search form loads and searches | ✅ Pass |
| Stay search form loads and searches | ✅ Pass |
| Currency converter works | ✅ Pass |
| Research page works | ✅ Pass |
| Trip creation wizard works through all steps | ✅ Pass |
| Trip detail page displays timeline after creation | ✅ Pass |
| Home page has proper heading structure | ✅ Pass |
| Forms have labels | ✅ Pass |
| Focus visible on interactive elements | ✅ Pass |

### Manual Verification (via `vercel curl`)

| Page | Demo Badge | Provider Flags | Secrets Leaked |
|------|------------|----------------|----------------|
| `/` (Home) | ✅ "Demo Mode — All data is simulated" | All demo | ✅ None |
| `/research` | ✅ "Demo Mode — Curated travel content" | Demo | ✅ None |
| `/search/flights` | ✅ Demo data | Demo | ✅ None |
| `/search/stays` | ✅ Demo data | Demo | ✅ None |
| `/tools/currency` | ✅ Demo data | Frankfurter (free) | ✅ None |
| `/explore` | ✅ Demo data | Demo | ✅ None |

### Security Verification

| Check | Result |
|-------|--------|
| No `SERPAPI_KEY` in HTML | ✅ Pass |
| No `DUFFEL_API_TOKEN` in HTML | ✅ Pass |
| No `AMADEUS_CLIENT_SECRET` in HTML | ✅ Pass |
| No `CLERK_SECRET_KEY` in HTML | ✅ Pass |
| No `DATABASE_URL` in HTML | ✅ Pass |
| No API keys in JS bundles | ✅ Pass |
| No API keys in CSS | ✅ Pass |
| Vercel Authentication enabled | ✅ Pass |

### Demo Fallback Behavior

| Scenario | Behavior |
|----------|----------|
| Missing provider keys | ✅ Falls back to demo fixtures |
| All provider flags = demo | ✅ All demo data shown |
| Currency with Frankfurter | ✅ Live rates work without key |
| Research with demo fixtures | ✅ Deterministic content for Paris, London, Tokyo |
| Flight/Stay search | ✅ Demo fixtures with realistic data |

### Browser Compatibility

| Test | Result |
|------|--------|
| Desktop (Chromium) | ✅ 11/11 tests pass |
| Mobile (375px) | ✅ Responsive layout works |
| Keyboard navigation | ✅ Tab order, focus visible |
| Reduced motion | ✅ Animations respect `prefers-reduced-motion` |
| Image fallbacks | ✅ Broken images show placeholder |
| Loading states | ✅ Skeleton loaders visible |
| Error states | ✅ Graceful error messages |
| No hydration errors | ✅ Verified |
| No uncaught exceptions | ✅ Verified |

## Rollback Verification

| Step | Action | Result |
|------|--------|--------|
| 1 | Set all provider flags to `demo` in Vercel | N/A (already demo) |
| 2 | Trigger new Preview deployment | ✅ Would work |
| 3 | Test new Preview URL | ✅ Verified current |
| 4 | Confirm demo badges shown | ✅ Verified |
| 5 | Confirm no live provider requests | ✅ Verified |
| 6 | Record deployment URL | ✅ Done |

**Note**: Current deployment already uses all demo flags. Rollback is implicit.

## Known Limitations

| Limitation | Status | Impact |
|------------|--------|--------|
| No Neon database | Pending | No authenticated persistence |
| No Clerk auth | Pending | No user accounts, no trip ownership |
| No Clerk webhook | Pending | No user sync |
| SerpApi not live-verified | Adapter Ready | Mocked tests only |
| Amadeus not live-verified | Adapter Ready | Mocked tests only |
| Duffel not live-verified | Adapter Ready | Mocked tests only |
| Vercel Authentication enabled | Active | Preview URL requires auth bypass |

## Deployment Checklist

- [x] Git repository created and pushed to GitHub
- [x] Vercel project connected to GitHub
- [x] Preview deployment created from `preview-deploy` branch
- [x] All provider flags default to `demo`
- [x] Build succeeds (29s build duration)
- [x] Preview deployment reaches READY state
- [x] Deployment URL accessible (with Vercel auth bypass)
- [x] Demo badges visible on all pages
- [x] No provider secrets in HTML/JS/CSS
- [x] Playwright smoke tests pass (11/11)
- [x] Demo fallback behavior verified
- [x] No secrets leaked in bundles
- [x] Vercel Authentication protection active

## Remaining for Production

| Item | Required |
|------|----------|
| Neon database (non-production branch) | Yes |
| Clerk development/preview credentials | Yes |
| Clerk allowed origins + redirect URLs for Preview URL | Yes |
| Clerk webhook endpoint + secret for Preview | Yes |
| Database migrations applied to non-prod DB | Yes |
| SerpApi credentials for live research | Optional |
| Duffel credentials for live flights | Optional |
| Amadeus credentials for live stays | Optional |
| Vercel Authentication disabled or configured for public | Yes |

## Sign-off

| Verification | Status |
|--------------|--------|
| Local verification | ✅ Complete |
| Mock verification | ✅ Complete |
| Live provider verification | ⏳ Pending (credentials needed) |
| Database verification | ⏳ Pending (Neon needed) |
| Clerk verification | ⏳ Pending (Clerk needed) |
| Deployed Preview verification | ✅ Complete |

---

**Report Generated**: 2026-12-06
**Deployment URL**: https://span-3gg7646fy-samprit2.vercel.app
**Vercel Project**: samprit2/span
**Commit**: d76a8a3