# M2.3: Collaboration, Sharing & Migration Design — Span Trip Planning Application

## Overview

This document defines the design for M2.3, extending the M2 persistence layer with:
- **Clerk webhook synchronization** for user lifecycle management
- **Share-token functionality** for read-only trip sharing
- **Collaborator management** with role-based access (owner/editor/viewer)
- **M1-to-M2 migration utility** for localStorage draft import

All features preserve M1 visual design and demo mode compatibility.

---

## 1. Authentication & User Synchronization

### 1.1 Clerk Webhook Endpoint

**Route**: `POST /api/webhooks/clerk`

### 1.2 Webhook Signature Verification

```typescript
// lib/auth/webhooks.ts
import { Webhook } from "svix";
import { headers } from "next/headers";
import { getDb, schema } from "@/lib/db/client";
import { eq } from "drizzle-orm";

const WEBHOOK_SECRET = process.env["CLERK_WEBHOOK_SECRET"];

export async function verifyClerkWebhook(
  payload: string,
  headers: Record<string, string>
): Promise<ClerkWebhookEvent> {
  if (!WEBHOOK_SECRET) {
    throw new Error("CLERK_WEBHOOK_SECRET not configured");
  }

  const wh = new Webhook(WEBHOOK_SECRET);
  let evt: ClerkWebhookEvent;

  try {
    evt = wh.verify(payload, headers) as ClerkWebhookEvent;
  } catch (err) {
    throw new Error("Invalid webhook signature");
  }

  return evt;
}
```

### 1.3 Event Handlers

| Event | Action | Idempotency |
|-------|--------|-------------|
| `user.created` | Upsert user to `users` table | Key: `user.id` |
| `user.updated` | Update user email/name/image | Key: `user.id` |
| `user.deleted` | Anonymize or soft-delete user data | Key: `user.id` |

### 1.4 User Data Retention Policy

| Data Type | On User Deletion | Retention |
|-----------|------------------|-----------|
| `users` row | Soft delete (`deleted_at`) | 90 days |
| `trips` owned | Transfer to `deleted_user` or anonymize | 90 days |
| `trip_collaborators` | Remove collaborator entries | Immediate |
| `share_tokens` | Revoke all tokens | Immediate |
| `draft_trips` | Delete | Immediate |
| Activity/audit logs | Keep (anonymized) | 1 year |

### 1.5 Duplicate Webhook Handling

- Store processed event IDs in `webhook_events` table (event_id, processed_at)
- Skip if event_id already exists
- Use `svix` message ID as deduplication key

---

## 2. Collaborator Roles & Permissions

### 2.1 Role Definitions

| Role | Read | Write | Delete | Share | Manage Collaborators | Delete Trip |
|------|------|-------|--------|-------|---------------------|-------------|
| **Owner** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Editor** | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Viewer** | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

### 2.2 Permission Matrix (API-level)

| Endpoint | Owner | Editor | Viewer |
|----------|-------|--------|--------|
| `GET /api/trips/[id]` | ✅ | ✅ | ✅ |
| `PATCH /api/trips/[id]` | ✅ | ✅ | ❌ |
| `DELETE /api/trips/[id]` | ✅ | ❌ | ❌ |
| `POST /api/trips/[id]/items` | ✅ | ✅ | ❌ |
| `PATCH/DELETE /api/trips/[id]/items/[itemId]` | ✅ | ✅ | ❌ |
| `POST /api/trips/[id]/saved-items` | ✅ | ✅ | ❌ |
| `POST /api/trips/[id]/collaborators` | ✅ | ❌ | ❌ |
| `PATCH/DELETE /api/trips/[id]/collaborators/[id]` | ✅ | ❌ | ❌ |
| `POST /api/trips/[id]/share-links` | ✅ | ✅ | ❌ |
| `DELETE /api/trips/[id]/share-links/[id]` | ✅ | ✅ | ❌ |

### 2.3 Invite States

| State | Description | Transitions |
|-------|-------------|-------------|
| `pending` | Invitation sent, not accepted | → `accepted`, `expired`, `cancelled` |
| `accepted` | User accepted, active collaborator | → `removed` |
| `expired` | Invitation expired (7 days) | Terminal |
| `cancelled` | Owner cancelled invitation | Terminal |
| `removed` | Owner removed collaborator | Terminal |

---

## 3. Share-Token Design

### 3.1 Token Format

```
span_share_<base64url(random_32_bytes)>
```

Example: `span_share_kJ8vL2mN9pQ3rT5wX7yZ1aB4cD6eF8gH`

- **Prefix**: `span_share_` for identification
- **Entropy**: 256 bits (32 bytes)
- **Encoding**: Base64URL (no padding, URL-safe)
- **Length**: 43 characters + prefix = 54 chars

### 3.2 Token Storage

```sql
-- share_tokens table (updated from M2)
CREATE TABLE share_tokens (
  id TEXT PRIMARY KEY,                    -- Internal ID (CUID2)
  token_hash TEXT NOT NULL UNIQUE,        -- SHA-256 hash of token
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'viewer',    -- 'viewer' only for shares
  expires_at TIMESTAMPTZ,                 -- NULL = no expiry
  created_at TIMESTAMPTZ DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,                 -- NULL = active
  created_by TEXT NOT NULL REFERENCES users(id)
);
```

**Security**: Store only `token_hash` (SHA-256). Never store raw token.

### 3.3 Token Operations

| Operation | Description |
|-----------|-------------|
| **Create** | Generate token, hash with SHA-256, store hash + metadata |
| **Validate** | Hash incoming token, lookup by hash, check expiry/revocation |
| **Revoke** | Set `revoked_at = NOW()` |
| **Expire** | Automatic via `expires_at` check |

### 3.4 Share Link URL

```
/share/<token>
```

- Routes to public trip view with read-only access
- No authentication required
- Respects token expiry and revocation

### 3.5 Read-Only vs Editable Links

| Link Type | Default | Use Case |
|-----------|---------|----------|
| **Read-only** | ✅ | Sharing with friends, family, travel agents |
| **Editable** | ❌ | Not supported in M2.3 (use collaborators) |

---

## 4. Token Expiration & Revocation

### 4.1 Expiration Options

| Option | Value | Description |
|--------|-------|-------------|
| **No expiry** | `null` | Link works indefinitely |
| **1 day** | `24h` | Quick share |
| **7 days** | `168h` | Default for travel planning |
| **30 days** | `720h` | Long-term planning |
| **Custom** | ISO 8601 | Specific date |

### 4.2 Revocation

- **Owner/Editor** can revoke any share link for their trip
- **Revoked tokens** return 404 (not 403) to avoid enumeration
- **Soft delete**: Set `revoked_at`, keep for audit

### 4.3 Cleanup Job

```sql
-- Run daily via cron
DELETE FROM share_tokens 
WHERE revoked_at IS NOT NULL 
  AND revoked_at < NOW() - INTERVAL '90 days';
```

---

## 5. Invite Management

### 5.1 Invite Flow

```
Owner invites by email
    │
    ▼
Create invitation record (status: pending, expires: 7 days)
    │
    ▼
If email configured → Send invitation email
    │
    ▼
User clicks link → /invite/<invitation_token>
    │
    ▼
If logged in → Accept immediately
    │
    ▼
If not logged in → Redirect to Clerk sign-up → Return to accept
    │
    ▼
Update invitation: status=accepted, accepted_at=NOW()
    │
    ▼
Create trip_collaborator record
```

### 5.2 Invitation Token

```
span_invite_<base64url(random_24_bytes)>
```

- Separate from share tokens
- Single-use (consumed on accept)
- Expires in 7 days

### 5.3 Duplicate Invite Behavior

- **Same email + same trip + pending** → Return existing invitation (idempotent)
- **Same email + same trip + accepted** → Return 409 "Already a collaborator"
- **Same email + same trip + expired/cancelled** → Create new invitation

### 5.4 Invitation Cancellation

- Only owner can cancel
- Sets status to `cancelled`
- Does not remove existing collaborator (separate action)

---

## 6. LocalStorage Migration (M1 → M2)

### 6.1 Migration Detection

```typescript
// lib/migration/m1-to-m2.ts
interface M1TripDraft {
  id: string;                    // e.g., "trip-1704067200000"
  title: string;
  description?: string;
  startDate: string;             // ISO date
  endDate: string;               // ISO date
  timezone: string;
  baseCurrency: string;
  localCurrency: string;
  destinations: M1Destination[];
  transport: M1Transport[];
  accommodations: M1Accommodation[];
  activities: M1Activity[];
  research: M1Research[];
  currency: M1Currency;
  status: string;
  createdAt: string;
  updatedAt: string;
}
```

### 6.2 Migration Process

```typescript
export async function migrateM1ToM2(userId: string): Promise<MigrationResult> {
  const drafts = getLocalStorageDrafts(userId);
  const results: MigrationResult[] = [];

  for (const draft of drafts) {
    // 1. Validate with Zod
    const validation = M1TripSchema.safeParse(draft);
    if (!validation.success) {
      results.push({ draftId: draft.id, status: "invalid", errors: validation.error });
      continue;
    }

    // 2. Check for duplicates (title + dates + user)
    const existing = await findDuplicateTrip(userId, draft);
    if (existing) {
      results.push({ draftId: draft.id, status: "duplicate", tripId: existing.id });
      continue;
    }

    // 3. Create server trip
    try {
      const trip = await createTripFromM1(userId, draft);
      results.push({ draftId: draft.id, status: "success", tripId: trip.id });
    } catch (err) {
      results.push({ draftId: draft.id, status: "failed", error: err.message });
    }
  }

  return results;
}
```

### 6.3 Migration UI

**Location**: `/trips/new` → "Import from local storage" button

**Flow**:
1. User clicks "Import"
2. Show preview of detected drafts (title, dates, destination count)
3. User selects which to import
4. Run migration, show progress
5. Display results with links to imported trips
6. Keep local drafts until user confirms "Delete local copies"

### 6.4 Partial Failure Handling

- **Per-draft transactions**: Each draft migrated independently
- **Retry button**: Re-run failed migrations
- **Corrupted drafts**: Mark as "corrupted", offer manual entry
- **Never auto-delete**: Local drafts preserved until explicit user action

### 6.5 Data Mapping (M1 → M2)

| M1 Field | M2 Field | Transform |
|----------|----------|-----------|
| `id: "trip-<timestamp>"` | `id: CUID2` | Generate new |
| `destinations[i].id: "dest-<index>"` | `id: CUID2` | Generate new |
| `transport[i].id` | `id: CUID2` | Generate new |
| `accommodations[i].id` | `id: CUID2` | Generate new |
| `activities[i].id` | `id: CUID2` | Generate new |
| `research[i].id` | `id: CUID2` | Generate new |
| `currency.rate` | `currency.rate` | Preserve |
| `collaborators[]` | `trip_collaborators` | Owner only initially |

---

## 7. Security & Abuse Controls

### 7.1 Rate Limiting

| Endpoint | Limit | Window |
|----------|-------|--------|
| `POST /api/webhooks/clerk` | 100/min | Per IP |
| `POST /api/trips/[id]/share-links` | 20/min | Per user |
| `POST /api/trips/[id]/collaborators` | 10/min | Per user |
| `GET /share/<token>` | 100/min | Per IP |

### 7.2 Abuse Prevention

- **Token enumeration**: Always return 404 for invalid/revoked/expired tokens
- **Email harvesting**: Never confirm if email exists in system
- **Invite spam**: Max 5 pending invites per trip per owner
- **Share link spam**: Max 10 active share links per trip

### 7.3 Audit Logging

```sql
CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,           -- 'create_share', 'revoke_share', 'invite_collaborator', etc.
  resource_type TEXT NOT NULL,    -- 'trip', 'share_token', 'collaborator'
  resource_id TEXT NOT NULL,
  metadata JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 8. Test Strategy

### 8.1 Unit Tests (Vitest)

| Module | Tests |
|--------|-------|
| `lib/auth/webhooks.ts` | Signature verification, valid/invalid/replay events |
| `lib/auth/collaborators.ts` | Role hierarchy, permissions, invite states |
| `lib/auth/share-tokens.ts` | Token generation, hashing, validation, expiry, revocation |
| `lib/migration/m1-to-m2.ts` | Valid/invalid/duplicate/corrupted drafts, partial failure |

### 8.2 Integration Tests

| Scenario | Tool |
|----------|------|
| Webhook: user.created → user.updated → user.deleted | Vitest + mocked Clerk |
| Share token: create → access → expire → revoke | Vitest + DB |
| Collaborator: invite → accept → change role → remove | Vitest + DB |
| Migration: valid + invalid + duplicate + corrupted | Vitest + localStorage mock |
| Permission matrix: all roles × all endpoints | Playwright |

### 8.3 E2E Tests (Playwright)

| Test | Description |
|------|-------------|
| `share-link-flow.test.ts` | Create share link → copy → open in incognito → verify read-only |
| `collaborator-invite.test.ts` | Owner invites editor → editor accepts → edits trip |
| `migration.test.ts` | localStorage draft → import → verify server trip |
| `webhook-replay.test.ts` | Send same webhook twice → idempotent |

### 8.4 Security Tests

| Test | Description |
|------|-------------|
| Invalid webhook signature → 401 |
| Replayed webhook → ignored |
| Expired share token → 404 |
| Revoked share token → 404 |
| Unknown share token → 404 |
| Editor cannot manage collaborators |
| Viewer cannot edit trip |
| Owner cannot remove self as last owner |

---

## 9. Environment Variables (Additions)

```env
# =============================================================================
# M2.3 COLLABORATION & WEBHOOKS
# =============================================================================

# Clerk Webhook
# Get from Clerk Dashboard → Webhooks → Signing Secret
CLERK_WEBHOOK_SECRET=

# Email (for collaborator invitations)
# Optional - if not set, invitations work via link only
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
SMTP_FROM="Span <noreply@span.app>"

# Rate Limiting (optional - uses defaults if not set)
RATE_LIMIT_WEBHOOKS_PER_MIN=100
RATE_LIMIT_SHARES_PER_MIN=20
RATE_LIMIT_INVITES_PER_MIN=10

# Share Token Config
DEFAULT_SHARE_EXPIRY_DAYS=7
MAX_ACTIVE_SHARES_PER_TRIP=10
MAX_PENDING_INVITES_PER_TRIP=5
```

---

## 10. API Endpoints Summary

### Webhooks
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/webhooks/clerk` | Svix signature | Clerk user lifecycle |

### Share Links
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/trips/[id]/share-links` | Editor+ | Create share link |
| GET | `/api/trips/[id]/share-links` | Editor+ | List share links |
| DELETE | `/api/trips/[id]/share-links/[shareId]` | Editor+ | Revoke share link |
| GET | `/share/[token]` | Public | Access shared trip (read-only) |

### Collaborators
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/trips/[id]/collaborators` | Owner | Invite collaborator |
| GET | `/api/trips/[id]/collaborators` | Editor+ | List collaborators |
| PATCH | `/api/trips/[id]/collaborators/[collaboratorId]` | Owner | Update role |
| DELETE | `/api/trips/[id]/collaborators/[collaboratorId]` | Owner | Remove collaborator |

### Invitations
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/invitations/[token]` | Public | Accept invitation |
| POST | `/api/invitations/[token]/accept` | Authenticated | Confirm acceptance |
| DELETE | `/api/invitations/[token]` | Owner | Cancel invitation |

### Migration
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/migration/drafts` | Authenticated | List localStorage drafts |
| POST | `/api/migration/import` | Authenticated | Import selected drafts |
| POST | `/api/migration/confirm` | Authenticated | Confirm & delete local drafts |

---

## 11. Database Schema Updates

### 11.1 Updated `share_tokens` Table

```sql
-- Migration 0002: Enhanced share tokens
ALTER TABLE share_tokens 
  ADD COLUMN id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  ADD COLUMN token_hash TEXT NOT NULL,
  ADD COLUMN role TEXT NOT NULL DEFAULT 'viewer',
  ADD COLUMN revoked_at TIMESTAMPTZ,
  ADD COLUMN created_by TEXT NOT NULL REFERENCES users(id);

-- Migrate existing tokens
UPDATE share_tokens SET 
  id = gen_random_uuid(),
  token_hash = encode(sha256(token::bytea), 'hex'),
  role = 'viewer',
  created_by = trip_id; -- Will need proper user lookup

-- Drop old token column (after migration)
ALTER TABLE share_tokens DROP COLUMN token;
```

### 11.2 New `invitations` Table

```sql
CREATE TABLE invitations (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT NOT NULL UNIQUE,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('editor', 'viewer')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'expired', 'cancelled')) DEFAULT 'pending',
  invited_by TEXT NOT NULL REFERENCES users(id),
  invited_at TIMESTAMPTZ DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_invitations_trip_id ON invitations(trip_id);
CREATE INDEX idx_invitations_email ON invitations(email);
CREATE INDEX idx_invitations_status ON invitations(status);
```

### 11.3 New `webhook_events` Table

```sql
CREATE TABLE webhook_events (
  id TEXT PRIMARY KEY,              -- Clerk event ID
  type TEXT NOT NULL,               -- 'user.created', 'user.updated', 'user.deleted'
  processed_at TIMESTAMPTZ DEFAULT NOW(),
  payload JSONB NOT NULL
);

CREATE INDEX idx_webhook_events_type ON webhook_events(type);
```

### 11.4 New `audit_logs` Table

```sql
CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  metadata JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
```

---

## 12. Migration Plan

### Phase 1: Webhook Foundation (Week 1)
- [ ] Create `POST /api/webhooks/clerk` with signature verification
- [ ] Implement user.created/updated/deleted handlers
- [ ] Add `webhook_events` table for deduplication
- [ ] Tests: valid, invalid, duplicate, replayed webhooks

### Phase 2: Share Tokens (Week 1-2)
- [ ] Migrate `share_tokens` table (hash storage, expiry, revocation)
- [ ] Implement `POST/GET/DELETE /api/trips/[id]/share-links`
- [ ] Implement `GET /share/[token]` public access
- [ ] UI: Create/copy/revoke share links in trip page
- [ ] Tests: token lifecycle, expiry, revocation, 404 behavior

### Phase 3: Collaborators (Week 2)
- [ ] Create `invitations` table
- [ ] Implement collaborator CRUD endpoints
- [ ] Implement invitation flow (pending → accepted)
- [ ] UI: Invite by email, role assignment, remove
- [ ] Tests: invite lifecycle, permissions, duplicate handling

### Phase 4: Migration Utility (Week 2-3)
- [ ] Build M1→M2 migration utility
- [ ] Create migration API endpoints
- [ ] Add "Import from localStorage" UI to trip creation
- [ ] Tests: valid/invalid/duplicate/corrupted drafts

### Phase 5: Polish & Security (Week 3)
- [ ] Rate limiting on all new endpoints
- [ ] Audit logging
- [ ] Cleanup jobs (expired tokens, old webhooks)
- [ ] Security tests (enumeration, replay, permissions)
- [ ] Documentation updates

---

## 13. Rollout & Rollback

### Feature Flags

```typescript
// lib/flags/m23.ts
export const m23Flags = {
  enableWebhooks: process.env.ENABLE_WEBHOOKS === "true",
  enableShareLinks: process.env.ENABLE_SHARE_LINKS === "true",
  enableCollaborators: process.env.ENABLE_COLLABORATORS === "true",
  enableMigration: process.env.ENABLE_MIGRATION === "true",
};
```

### Rollback Procedure

```bash
# 1. Disable feature flags
vercel env add ENABLE_WEBHOOKS false
vercel env add ENABLE_SHARE_LINKS false
vercel env add ENABLE_COLLABORATORS false
vercel env add ENABLE_MIGRATION false

# 2. Rollback deployment
vercel rollback <deployment-url>

# 3. Verify M2.2 functionality intact
curl -f https://span.app/api/trips | jq '.trips | length'
```

---

## 14. Documentation Updates

| File | Updates |
|------|---------|
| `README.md` | Share links, collaborators, migration sections |
| `.env.example` | Add `CLERK_WEBHOOK_SECRET`, email config, rate limits |
| `docs/specs/m2-collaboration-design.md` | This document |
| `docs/qa/m2-collaboration-report.md` | QA report after implementation |
| `docs/qa/m2-known-issues.md` | Add M2.3 specific issues |

---

## Summary

This design provides:

| Feature | Status | Key Decisions |
|---------|--------|---------------|
| **Clerk Webhooks** | 📋 Designed | Svix verification, idempotent, soft-delete users |
| **Share Tokens** | 📋 Designed | SHA-256 hash storage, read-only links, 404 on invalid |
| **Collaborators** | 📋 Designed | Owner-only management, email invites, role hierarchy |
| **M1→M2 Migration** | 📋 Designed | Per-draft validation, duplicate detection, partial failure handling |
| **Security** | 📋 Designed | Rate limits, audit logs, token enumeration prevention |

All features maintain **demo mode compatibility** and **M1 visual design**. No real provider integrations required.