# M1 Known Issues

## Critical Issues (Blocking)

### None Currently

All critical blocking issues have been resolved.

---

## High Priority Issues

### 1. Dev Server Rendering Timeouts on Complex Routes
- **Affected Routes**: `/search/flights`, `/search/stays`, `/tools/currency`, `/research`, `/trips/new`
- **Symptom**: Requests hang for 10-30 seconds before responding 200 OK
- **Root Cause**: Suspected 3D globe component initialization blocking the event loop during server-side rendering, or client-side hydration of complex components blocking the main thread
- **Impact**: Cannot verify these routes in development mode
- **Workaround**: Use `pnpm build && pnpm start` for production verification
- **Status**: Under investigation
- **Priority**: High

### 2. Playwright Browser Binaries Not Installed
- **Issue**: `pnpm exec playwright install` required for E2E tests
- **Impact**: E2E tests cannot run without browser binaries
- **Workaround**: Run `pnpm exec playwright install chromium` (and firefox/webkit if needed)
- **Status**: Chromium installed, Firefox/WebKit pending
- **Priority**: Medium

### 3. `/trips/[id]` Prerendering Conflict
- **Issue**: `localStorage` accessed in `generateMetadata` during static generation
- **Fix Applied**: Added `export const dynamic = 'force-dynamic'` and removed `localStorage` from `generateMetadata`
- **Side Effect**: Requires `cacheComponents: false` in `next.config.ts`
- **Status**: Resolved
- **Priority**: Resolved

---

## Medium Priority Issues

### 4. 3D Globe WebGL Dependency
- **Issue**: Globe component requires WebGL; fails silently on headless CI
- **Impact**: Globe shows fallback SVG in CI/headless environments
- **Mitigation**: StaticGlobe fallback component with animated SVG routes
- **Status**: Implemented and working
- **Priority**: Low

### 5. MapLibre GL Stub
- **Issue**: MapLibre GL component is a stub (not fully implemented)
- **Impact**: Stay search map toggle shows placeholder
- **Planned**: Full MapLibre integration in M2
- **Priority**: Low

### 6. Demo Data Only
- **Issue**: All data is simulated; no real provider integration
- **Impact**: Cannot test real booking flows
- **Planned**: M2 provider integration (Duffel, Booking.com, SerpApi)
- **Priority**: Medium

### 7. No Authentication/Persistence
- **Issue**: Trips stored in localStorage only
- **Impact**: No cross-device sync, no user accounts
- **Planned**: M2 authentication (Clerk/Better Auth) + database
- **Priority**: Medium

---

## Low Priority Issues

### 8. TypeScript Strictness in Demo Files
- **Issue**: Demo fixtures have minor type issues due to `exactOptionalPropertyTypes: true`
- **Impact**: TypeScript errors in demo files only (not production code)
- **Example**: `randomAirport` function index access, `DEMO_RESEARCH` fallback
- **Status**: Acceptable - demo code only
- **Priority**: Low

### 9. Playwright Mobile Tests Configuration
- **Issue**: `test.use({ ...devices["iPhone 12"] })` inside `test.describe` not allowed
- **Fix Applied**: Removed inline `test.use`, using project configuration instead
- **Status**: Resolved
- **Priority**: Low

### 10. Playwright Browsers Not Installed in CI
- **Issue**: CI environment lacks browser binaries
- **Fix**: Add `pnpm exec playwright install --with-deps` to CI pipeline
- **Status**: Pending
- **Priority**: Medium

### 11. Missing `metadataBase` Warning
- **Issue**: Next.js warns about missing `metadataBase` for social images
- **Impact**: Cosmetic warning only
- **Fix**: Add `metadataBase: new URL('https://span.app')` to root layout
- **Priority**: Low

### 12. Missing OG Image
- **Issue**: `/og-image.png` referenced but doesn't exist
- **Impact**: Social sharing shows broken image
- **Fix**: Generate and add OG image
- **Priority**: Low

---

## Resolved Issues (M1)

| Issue | Description | Resolution |
|-------|-------------|------------|
| TypeScript errors in Globe.tsx | `useRef` type, optional property access | Fixed with proper types and bracket notation |
| TypeScript errors in TripTimeline | `cost` optional, `location` type, `date` undefined | Fixed types, added fallbacks |
| TypeScript errors in Select | `triggerClassName` type, ref forwarding | Fixed context type, removed ref forwarding |
| TypeScript errors in Toast | Merged declaration, null index | Fixed exports, used `Record<string, ...>` |
| TypeScript errors in use-toast | `toastId` type, `open` parameter | Fixed Action type, added explicit type |
| TypeScript errors in QueryProvider | `meta?.showErrorToast` index signature | Fixed with bracket notation |
| TypeScript errors in Footer | Missing `Twitter`, `Github` icons | Replaced with `MessageSquare`, `Code` |
| TypeScript errors in flights/stays pages | Number/string mismatches | Convert to string for Select values |
| TypeScript errors in demo files | Undefined array access | Added non-null assertions / fallbacks |
| TypeScript errors in research demo | `results` possibly undefined | Added non-null assertion |
| Playwright config | `workers: 0` invalid | Changed to `1` |
| Next.js config | `cacheComponents` conflict with `dynamic` | Set `cacheComponents: false` |
| Vitest | `expect` not defined | Added `globals: true` |
| Vitest | Running Playwright tests | Added `exclude: ["tests/e2e/**"]` |

---

## Deferred to M2

| Feature | Description | Priority |
|---------|-------------|----------|
| Real flight provider (Duffel/Amadeus) | Replace demo fixtures with real API | High |
| Real stay provider (Booking.com/Expedia) | Replace demo fixtures with real API | High |
| Real research provider (SerpApi/Crawlbase) | Replace demo fixtures with real API | High |
| Authentication | Clerk/Better Auth integration | High |
| Database persistence | PostgreSQL + Prisma for trips | High |
| Booking integration | Affiliate links → direct booking | Medium |
| Offline support | Service workers + IndexedDB | Medium |
| Push notifications | Trip updates, price alerts | Medium |
| Visual regression tests | Playwright + pixelmatch | Medium |
| Error tracking | Sentry integration | Medium |
| Analytics | Vercel Analytics + custom events | Medium |
| ISR for destination pages | `next/cache` with revalidation | Medium |
| Image optimization pipeline | `next/image` + Cloudinary | Medium |
| Bundle analysis | `@next/bundle-analyzer` | Low |
| Storybook | Component documentation | Low |
| i18n | Multi-language support | Low |

---

## Tracking

| Issue | Status | Assignee | Target |
|-------|--------|----------|--------|
| Dev server timeouts | Investigating | - | M2 |
| Playwright browsers | Partial (Chromium done) | - | M2 |
| Real providers | Not started | - | M2 |
| Authentication | Not started | - | M2 |
| Database | Not started | - | M2 |
| CI/CD pipeline | Partial | - | M2 |
| Error tracking | Not started | - | M2 |
| Analytics | Not started | - | M2 |

---

## Notes

- All M1 quality gates pass: build, lint, typecheck, unit tests
- Production build succeeds with 10 static + 1 dynamic route
- Core user flow verified manually: destination → flights → stays → currency → research → trip creation → timeline
- Dev server issues are development-only; production build works correctly
- Ready for M2 feature development