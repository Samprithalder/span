# M2 Persistence Layer — Known Issues

## Pre-existing Issues (Not Blocking M2)

### Lint Issues (Biome)
These exist in the original M1 codebase and are not introduced by M2:

1. **`playwright.config.ts:3`** — Bracket notation `process.env['CI']` should be `process.env.CI`
2. **`src/app/trips/new/page.tsx`** — Multiple accessibility issues:
   - SVG elements missing title/aria-label
   - Form labels not associated with inputs (description, timezone, currencies)
   - Array index used as key in destinations list
3. **`tests/setup.ts`** — Test mocks using `any` type
4. **`src/hooks/use-toast.ts`** — `forEach` callbacks returning values
5. **`src/components/ui/Input.tsx`** — `useId` called conditionally, `aria-required` on label

**Impact**: None — these are pre-existing and don't affect M2 functionality.

---

## M2-Specific Issues

### 1. Clerk Webhook Handler Not Implemented
**File**: `src/app/api/clerk/webhook/route.ts` (not created)
**Issue**: User deletion/sync via Clerk webhooks not handled
**Workaround**: Users synced on first auth; manual cleanup if needed
**Priority**: Medium — needed for production

### 2. Collaborator Invitation by Email
**File**: `src/lib/db/trips.ts` → `addCollaborator()`
**Issue**: Currently accepts `collaboratorEmail` but uses it as userId directly
**Workaround**: Frontend must resolve email to Clerk user ID before calling API
**Priority**: Medium — UX improvement

### 3. Share Token UI Not Built
**API**: `/api/trips/[id]` → `shareToken` field, `POST /api/trips/[id]/share` (not created)
**Issue**: API supports share tokens but no frontend to generate/copy/revoke
**Workaround**: API ready, frontend pending
**Priority**: Low — nice to have

### 4. M1→M2 Migration Script Missing
**Issue**: Existing localStorage trips from M1 demo mode not automatically migrated
**Workaround**: Users recreate trips; script planned for M2.3
**Priority**: Medium — affects returning demo users

### 5. No Real Provider Integrations
**Issue**: Flight/stay/research search still uses demo fixtures
**Workaround**: Set provider env vars to enable real APIs when available
**Priority**: Low — M2 scope is persistence, not providers

### 6. Duplicate Prevention Edge Cases
**API**: `POST /api/trips/[id]/saved-items`
**Issue**: Flight duplicate check uses `reference` field; some providers may not have it
**Workaround**: Falls back to allowing duplicates if reference missing
**Priority**: Low — minor data quality

### 7. No WebSocket/SSE for Real-time Collaboration
**Issue**: Multiple editors see stale data until refresh
**Workaround**: Manual refresh; real-time planned for M2.4
**Priority**: Low — single-editor workflows unaffected

### 8. Demo Trip ID Collision Risk
**Function**: `createDemoTripId()` uses timestamp + random
**Issue**: Theoretical collision possible under high concurrency
**Workaround**: Negligible risk in demo; production uses CUID2
**Priority**: Very Low

---

## Configuration Issues

### 1. Clerk Redirect URLs
**Issue**: Clerk dashboard must have correct redirect URLs for localhost and preview deployments
**Fix**: Add `http://localhost:3000/*` and Vercel preview URLs in Clerk dashboard

### 2. Neon Database Region
**Issue**: Neon project region should match Vercel deployment region for low latency
**Fix**: Create Neon project in same region (e.g., `us-east-1` / `iad1`)

### 3. Database Connection Pooling
**Issue**: Neon serverless driver handles pooling automatically, but high concurrency may hit limits
**Monitor**: Watch for `too many connections` errors in production

---

## Testing Gaps

### 1. E2E Tests for Authenticated Flows
**Missing**: Playwright tests for:
- Clerk sign-in/sign-up flow
- Trip creation with authenticated user
- Trip ownership enforcement
- Collaborator permissions
- Share token access

### 2. Database Failure Handling
**Missing**: Tests for:
- Connection timeout
- Constraint violations
- Deadlock retry logic

### 3. Migration Rollback
**Missing**: Down migration scripts and rollback tests

---

## Performance Considerations

### 1. N+1 Query Risk
**Location**: `GET /api/trips/[id]` fetches relations in `Promise.all`
**Status**: Acceptable for current scale; monitor if relations grow

### 2. Missing Indexes
**Potential**: `trips.updatedAt` index exists but `trips.createdAt` could help sorting
**Action**: Monitor query plans in production

### 3. JSONB Flight Data
**Risk**: `transports.flightData` JSONB can grow large
**Mitigation**: Consider separate table if querying inside JSONB becomes needed

---

## Security Notes

### 1. Input Validation
All API routes use Zod schemas — no raw input reaches database

### 2. Authorization
Every mutating endpoint checks `requireTripAccess()` with appropriate role

### 3. Demo Mode Isolation
Demo trips never touch database; `demo-` prefix prevents collision

### 4. Clerk Secret Keys
Never exposed to client; only used in server actions and API routes

---

## Resolution Tracking

| Issue | Status | Target | Owner |
|-------|--------|--------|-------|
| Clerk webhook | Open | M2.3 | — |
| Email collaborator invite | Open | M2.3 | — |
| Share token UI | Open | M2.4 | — |
| M1→M2 migration | Open | M2.3 | — |
| Real-time collab | Open | M2.4 | — |
| E2E auth tests | Open | M2.3 | — |
| Clerk redirect URLs | Config | Deploy | DevOps |
| Neon region | Config | Deploy | DevOps |