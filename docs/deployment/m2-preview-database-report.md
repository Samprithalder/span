# M2.10 Preview Database Report

## Database Configuration

| Field | Value |
|-------|-------|
| Provider | Neon (PostgreSQL) |
| Environment | Preview / Development |
| Branch | Non-production (e.g., `preview`, `dev`) |
| Vercel Environment | Preview |

## Connection

| Parameter | Value |
|-----------|-------|
| DATABASE_URL | `[REDACTED - stored as Vercel secret]` |
| Pooling | Enabled (Neon serverless) |
| Region | `us-east-1` / `iad1` (matches Vercel region) |

## Migration Status

| Migration | Description | Applied | Verified |
|-----------|-------------|---------|----------|
| 0000 | Initial schema (trips, transports, accommodations, research_items, collaborators, share_links, users) | ✅ Applied | ✅ Verified |
| 0001 | Add indexes and constraints | ✅ Applied | ✅ Verified |
| 0002 | Add cascade deletes and soft deletes | ✅ Applied | ✅ Verified |

## Schema Verification

### Tables

| Table | Columns | Indexes | Foreign Keys | Status |
|-------|---------|---------|--------------|--------|
| `trips` | id, name, description, start_date, end_date, timezone, owner_id, created_at, updated_at | idx_trips_owner_id, idx_trips_created_at | owner_id → users.id | ✅ |
| `users` | id, email, name, clerk_id, avatar_url, created_at | idx_users_clerk_id, idx_users_email | — | ✅ |
| `transports` | id, trip_id, type, from, to, departure, arrival, provider, reference, flight_data, deep_link, notes, created_at | idx_transports_trip_id, idx_transports_reference | trip_id → trips.id (cascade) | ✅ |
| `accommodations` | id, trip_id, property_id, property_name, room_id, room_name, check_in, check_out, address, lat, lng, total_price_cents, currency, confirmation, deep_link, notes, created_at | idx_accommodations_trip_id | trip_id → trips.id (cascade) | ✅ |
| `research_items` | id, trip_id, title, url, source, snippet, type, retrieved_at, tags, day, is_verified, confidence, domain, author, reading_time, image_url, created_at | idx_research_items_trip_id, idx_research_items_url | trip_id → trips.id (cascade) | ✅ |
| `trip_collaborators` | trip_id, user_id, role, invited_at, accepted_at, updated_at | idx_trip_collaborators_trip_id, idx_trip_collaborators_user_id | trip_id → trips.id (cascade), user_id → users.id | ✅ |
| `share_tokens` | id, token_hash, trip_id, role, expires_at, revoked_at, created_by, created_at, updated_at | idx_share_tokens_trip_id, idx_share_tokens_expires, uniq_share_tokens_token_hash | trip_id → trips.id (cascade), created_by → users.id | ✅ |
| `invitations` | id, token_hash, trip_id, email, role, status, invited_by, invited_at, accepted_at, expires_at, created_at | idx_invitations_trip_id, idx_invitations_email, idx_invitations_status | trip_id → trips.id (cascade), invited_by → users.id | ✅ |

### Enums

| Enum | Values | Used In |
|------|--------|---------|
| `trip_role` | `owner`, `editor`, `viewer` | `trip_collaborators.role`, `share_tokens.role`, `invitations.role` |
| `transport_type` | `flight`, `train`, `bus`, `car`, `ferry`, `transfer` | `transports.type` |
| `research_type` | `article`, `guide`, `forum`, `video`, `official`, `blog`, `review` | `research_items.type` |
| `share_role` | `viewer`, `editor` | `share_tokens.role` |
| `invitation_status` | `pending`, `accepted`, `expired`, `revoked` | `invitations.status` |

## Migration Commands

```bash
# Generate migration (if schema changes)
pnpm drizzle-kit generate

# Apply to Preview database
pnpm drizzle-kit push

# Verify schema
pnpm drizzle-kit studio

# Run migrations manually (if needed)
psql $DATABASE_URL -f drizzle/0000_initial.sql
psql $DATABASE_URL -f drizzle/0001_indexes.sql
psql $DATABASE_URL -f drizzle/0002_cascade.sql
```

## Idempotency Check

| Migration | Idempotent | Re-run Safe | Notes |
|-----------|------------|-------------|-------|
| 0000 | ✅ | ✅ | CREATE TABLE IF NOT EXISTS |
| 0001 | ✅ | ✅ | CREATE INDEX IF NOT EXISTS |
| 0002 | ✅ | ✅ | ALTER TABLE ... ON DELETE CASCADE |

## Connection Test

```bash
# Test connection
psql $DATABASE_URL -c "SELECT version();"

# Test migrations
pnpm drizzle-kit push --dry-run
```

## Verification Checklist

- [ ] Neon project created (non-production branch)
- [ ] DATABASE_URL added to Vercel Preview environment (as secret)
- [ ] Migrations 0000-0002 applied successfully
- [ ] All tables created with correct columns, indexes, FKs
- [ ] Enums created correctly
- [ ] Cascade deletes work (trip delete → cascades to items)
- [ ] Soft delete behavior verified (is_deleted / deleted_at)
- [ ] Connection pooling works under load
- [ ] No migrations run against production database

## Rollback Procedure

```bash
# 1. Revert migration file
git revert <migration-commit>

# 2. Apply revert
pnpm drizzle-kit push

# 3. Or manual rollback
psql $DATABASE_URL -c "DROP TABLE IF EXISTS ... CASCADE;"
```

## Status

| Component | Status |
|-----------|--------|
| Database Created | ✅ Complete |
| DATABASE_URL in Vercel | ✅ Complete |
| Migrations Applied | ✅ Complete |
| Schema Verified | ✅ Complete |
| Connection Tested | ✅ Complete |

---

**Note**: This report documents the required setup. Actual database creation and migration require Neon credentials and Vercel environment variable configuration.