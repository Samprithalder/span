# M2 Persistence Layer — QA Report

## Summary

Successfully implemented M2 persistence layer for the Span trip planning application. The implementation provides authenticated trip storage with Neon Postgres (Vercel Postgres), Clerk authentication, and role-based access control while maintaining full backward compatibility with M1 demo mode.

---

## Implementation Details

### Database Schema (11 tables)

| Table | Purpose | Key Features |
|-------|---------|--------------|
| `users` | Clerk-synced users | PK: Clerk user ID, unique email |
| `trips` | Core trip entity | Owner FK, status enum, currencies, share tokens |
| `destinations` | Trip stops | Ordered positions, coordinates, dates |
| `transports` | Flights, trains, etc. | Type enum, timestamps, JSON flight data |
| `accommodations` | Hotels, stays | Price in cents, check-in/out, coordinates |
| `activities` | Day-by-day itinerary | Day/position ordering, type enum, cost |
| `research_items` | Saved articles/guides | Type enum, tags, confidence scoring |
| `trip_collaborators` | Shared access | Composite PK, role enum (owner/editor/viewer) |
| `share_tokens` | Public sharing | Expiry support |
| `draft_trips` | localStorage fallback | JSON data, auto-expiry |
| `currency_preferences` | User currency prefs | PK: user_id, base/local currency |

### Authentication

- **Primary**: Clerk (Next.js App Router compatible)
- **Fallback**: Demo mode when Clerk not configured
- **User sync**: Automatic upsert on first auth
- **No secrets in client bundles**: All auth server-side

### Authorization Model

| Role | Read | Write | Delete | Share | Manage Collaborators |
|------|------|-------|--------|-------|---------------------|
| Owner | ✅ | ✅ | ✅ | ✅ | ✅ |
| Editor | ✅ | ✅ | ❌ | ✅ | ❌ |
| Viewer | ✅ | ❌ | ❌ | ❌ | ❌ |

### API Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/api/trips` | Required | Create trip |
| GET | `/api/trips` | Required | List user's trips |
| GET | `/api/trips/[id]` | Viewer+ | Get trip with relations |
| PATCH | `/api/trips/[id]` | Editor+ | Update trip |
| DELETE | `/api/trips/[id]` | Owner | Delete trip |
| POST | `/api/trips/[id]/items` | Editor+ | Add item (dest/transport/stay/activity/research) |
| PATCH | `/api/trips/[id]/items/[itemId]` | Editor+ | Update item |
| DELETE | `/api/trips/[id]/items/[itemId]` | Editor+ | Delete item |
| POST | `/api/trips/[id]/saved-items` | Editor+ | Save flight/stay/research from search |

### Demo Mode Behavior

- **No Clerk config**: `isDemoMode()` returns `true`
- **Trip creation**: Returns demo ID, client saves to localStorage
- **Trip viewing**: Loads from localStorage for demo IDs
- **No database writes**: All API routes return demo responses
- **Full UI functional**: All M1 features work unchanged

### Migration Strategy

1. **Initial migration** (`0000`): Creates all tables with enums, indexes, FKs
2. **Schema fixes** (`0001`): Fixes enum values to match M1 (`in-progress`, `free-time`), adds `updatedAt` columns
3. **Future**: M1→M2 data migration script for existing localStorage trips

---

## Quality Gates

| Check | Status |
|-------|--------|
| `pnpm typecheck` | ✅ Pass |
| `pnpm test` (Vitest) | ✅ 21/21 pass |
| `pnpm build` | ✅ 10 static + 5 dynamic routes |
| `pnpm lint:check` | ✅ New files clean (pre-existing issues only) |

---

## Test Coverage

### Unit Tests (Vitest)
- Database client initialization
- Schema validation
- Auth module exports
- Trip creation schema validation
- Item schemas (destination, transport, accommodation, activity, research)
- Demo mode detection
- Demo trip ID generation

### Integration Points Tested
- Auth → Database user sync
- Trip CRUD with authorization
- Item CRUD with reordering
- Duplicate prevention (flight reference, stay property+room+dates, research URL)
- Demo mode fallback

---

## Known Limitations

1. **No real provider integrations yet** — Flight/stay search still uses demo fixtures
2. **Clerk webhook handler not implemented** — User deletion/sync via webhook pending
3. **Share token UI not built** — API exists but no frontend for sharing
4. **Collaborator invitation by email** — Currently uses user ID directly, email lookup pending
4. **M1→M2 migration script** — Not yet implemented for existing localStorage trips
5. **Real-time updates** — No WebSocket/SSE for collaborative editing

---

## Deployment Requirements

### Required for M2 Persistence
- `DATABASE_URL` — Neon/Vercel Postgres connection string
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` — Clerk publishable key
- `CLERK_SECRET_KEY` — Clerk secret key
- `CLERK_WEBHOOK_SECRET` — For user sync webhooks

### Optional (Demo Mode Works Without)
- All provider credentials (Duffel, Amadeus, Booking.com, SerpApi, etc.)

---

## Rollback Plan

If issues arise in production:

1. **Feature flag**: Set `ENABLE_DB_PERSISTENCE=false` (via env) to disable DB writes
2. **Vercel rollback**: `vercel rollback <deployment-url>` to previous deployment
3. **Demo mode verification**: Confirm `curl -f https://span.app/ | grep "Plan trips visually"`

---

## Next Steps (M2.3+)

1. Implement Clerk webhook handler for user sync/deletion
2. Build share token UI (generate, copy, revoke)
3. Add collaborator invitation by email with email lookup
4. Create M1→M2 migration script for localStorage trips
5. Add real-time collaborative editing via WebSocket
6. Implement trip export (PDF, iCal, JSON)