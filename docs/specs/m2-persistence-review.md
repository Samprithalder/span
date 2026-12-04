# M2 Persistence Layer Review

## Schema Review

### ✅ Correct Items
- Foreign keys with cascade delete on all trip-dependent tables
- Indexes on `userId`, `tripId`, `shareToken` for common lookups
- Timestamps with timezone on all tables
- Currency stored as 3-char varchar with cents as integer
- JSONB for flight data (provider-specific)
- Primary keys use CUID2 for collision resistance

### ⚠️ Issues to Address

#### 1. Trip Status Enum Mismatch
**M1 Domain**: `["draft", "planning", "confirmed", "in-progress", "completed", "cancelled"]`
**M2 Schema**: `["draft", "planning", "confirmed", "in_progress", "completed", "cancelled"]`

**Fix**: Use `in-progress` (hyphen) to match M1 domain. Create migration.

#### 2. Activity Type Enum Mismatch
**M1 Domain**: `["sightseeing", "dining", "experience", "transfer", "free-time", "meeting", "other"]`
**M2 Schema**: `["sightseeing", "dining", "experience", "transfer", "free_time", "meeting", "other"]`

**Fix**: Use `free-time` (hyphen) to match M1 domain. Create migration.

#### 3. Research Type Enum Missing Values
**M1 Domain**: Includes all enum values
**M2 Schema**: Includes all enum values ✅

#### 4. Transport Type Enum
**M1 Domain**: `["flight", "train", "bus", "car", "ferry", "transfer"]`
**M2 Schema**: Same ✅

#### 5. Trip Role Enum
**M1 Domain**: `["owner", "editor", "viewer"]`
**M2 Schema**: Same ✅

#### 6. Missing `updatedAt` on Activities/Research/Destinations
These tables only have `createdAt`. For optimistic locking and audit trail, add `updatedAt` with `$onUpdate`.

#### 7. Duplicate `dayPosition` Column in Activities
In schema.ts line 217 and 232 - duplicate definition. Fixed in code but verify migration.

#### 8. Draft Trips `userId` Nullable
Allows anonymous drafts. Should be nullable for unauthenticated demo mode ✅

#### 9. Currency Precision
`totalPriceCents` as integer ✅, `confidence` as numeric(3,2) ✅

#### 10. Share Token Expiry
Nullable for indefinite sharing ✅

### Migration Required
Create `0001_fix_enums_and_timestamps.sql` with:
- Rename `in_progress` → `in-progress` in trip_status enum
- Rename `free_time` → `free-time` in activity_type enum
- Add `updatedAt` columns to destinations, transports, accommodations, activities, research_items, trip_collaborators, share_tokens

### Compatibility Notes
- Clerk user IDs are strings (e.g., `user_2x...`) - compatible with text PK
- Demo mode uses localStorage with `trip-{timestamp}` IDs - different from CUID2
- M1 Trip type uses `in-progress` and `free-time` - schema must match
- Zod schemas in `src/lib/domain/trip.ts` are the source of truth for API contracts

---

## Action Items

1. Create enum fix migration
2. Add updatedAt columns migration
3. Update schema.ts to match M1 domain enums
4. Regenerate migration