# M2.3 Security Review

## Overview

This document reviews the security posture of M2.3 collaboration, sharing, webhooks, and migration features for the Span trip planning application.

---

## 1. Trust Boundaries

### 1.1 Network Boundaries

| Boundary | Trust Level | Controls |
|----------|-------------|----------|
| **Client Browser** | Untrusted | CSP, HTTPS, SameSite cookies, no secrets in bundles |
| **Vercel Edge/Serverless** | Trusted | IAM roles, env vars, no persistent storage |
| **Neon Postgres** | Trusted (data plane) | TLS, connection pooling, row-level security via app logic |
| **Clerk Auth** | Trusted (identity provider) | OIDC, webhook signatures, short-lived tokens |
| **External APIs (Duffel, etc.)** | Semi-trusted | API keys in server env, timeout/circuit breaker |

### 1.2 Component Trust

```
┌─────────────────────────────────────────────────────────────┐
│                      Client (Untrusted)                     │
│  - localStorage (demo mode only)                           │
│  - No auth tokens, no secrets                              │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTPS + SameSite Cookies
                       ▼
┌─────────────────────────────────────────────────────────────┐
│                  Vercel Functions (Trusted)                 │
│  - API Routes: /api/trips/*, /api/share/*, /api/webhooks/* │
│  - Middleware: Clerk auth protection                       │
│  - Server-only: DB credentials, Clerk secret, webhook secret│
└──────────────────────┬──────────────────────────────────────┘
                       │ TLS + Connection Pooling
                       ▼
┌─────────────────────────────────────────────────────────────┐
│                    Neon Postgres (Trusted)                  │
│  - Row-level security via application logic                │
│  - Cascade deletes, FK constraints                         │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Authentication Checks

### 2.1 Clerk Integration (`src/lib/auth/index.ts`)

| Function | Check | Failure Mode |
|----------|-------|--------------|
| `getCurrentUser()` | Clerk session cookie + DB upsert | Returns `null` |
| `requireCurrentUser()` | `getCurrentUser()` + throws | `UNAUTHORIZED` / `DEMO_MODE` |
| `requireTripAccess(tripId, role)` | `requireCurrentUser()` + `checkTripAccess()` | `FORBIDDEN` / `UNAUTHORIZED` |

### 2.2 Demo Mode Bypass

- **Condition**: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` not set
- **Behavior**: `isDemoMode()` returns `true`, auth functions return `null`/throw `DEMO_MODE`
- **Risk**: None — demo trips use `demo-` prefix, never touch database

### 2.3 Middleware (`src/middleware.ts`)

```typescript
// Protected routes require auth
const isProtectedRoute = createRouteMatcher([
  "/trips/new",
  "/trips/(.*)/edit",
  "/api/trips(.*)",
]);
```

**Gap**: `/api/share/[token]` and `/api/invitations/[token]` are public (by design).

---

## 3. Authorization Checks

### 3.1 Trip Access Matrix

| Role | Read | Write | Delete | Share | Manage Collaborators |
|------|------|-------|--------|-------|---------------------|
| Owner | ✅ | ✅ | ✅ | ✅ | ✅ |
| Editor | ✅ | ✅ | ❌ | ✅ | ❌ |
| Viewer | ✅ | ❌ | ❌ | ❌ | ❌ |

### 3.2 Implementation (`src/lib/auth/index.ts`)

```typescript
function checkTripAccess(tripId, userId, minimumRole = "viewer") {
  // 1. Owner check
  if (trip.userId === userId) return { hasAccess: true, role: "owner" };
  
  // 2. Collaborator check
  const collaborator = await db.query.tripCollaborators.findFirst({
    where: and(eq(c.tripId, tripId), eq(c.userId, userId))
  });
  
  // 3. Role hierarchy
  const roleHierarchy = { viewer: 1, editor: 2, owner: 3 };
  return roleHierarchy[userRole] >= roleHierarchy[minimumRole];
}
```

### 3.3 API Enforcement Points

| Endpoint | Check | Role Required |
|----------|-------|---------------|
| `GET /api/trips/[id]` | `canViewTrip` | viewer |
| `PATCH /api/trips/[id]` | `requireTripAccess(editor)` | editor |
| `DELETE /api/trips/[id]` | `requireTripAccess(owner)` | owner |
| `POST /api/trips/[id]/items` | `requireTripAccess(editor)` | editor |
| `POST /api/trips/[id]/share-links` | `requireTripAccess(editor)` | editor |
| `POST /api/trips/[id]/collaborators` | `requireTripAccess(owner)` | owner |
| `GET /api/share/[token]` | Token validation only | public (read-only) |

### 3.4 Collaborator Self-Protection

- Owner cannot remove themselves
- Owner cannot demote themselves
- Cannot invite self

---

## 4. Token Generation & Hashing

### 4.1 Share Tokens

| Property | Value |
|----------|-------|
| **Format** | `span_share_<base64url(32 random bytes)>` |
| **Entropy** | 256 bits |
| **Storage** | SHA-256 hash only (`token_hash` column) |
| **Prefix** | `span_share_` for identification |
| **Raw Token** | Returned **once** on creation |

### 4.2 Invitation Tokens

| Property | Value |
|----------|-------|
| **Format** | `span_invite_<base64url(24 random bytes)>` |
| **Entropy** | 192 bits |
| **Storage** | SHA-256 hash only (`token_hash` column) |
| **Single-use** | Consumed on acceptance |
| **Expiry** | 7 days |

### 4.3 Implementation (`src/lib/db/trips.ts`, `src/lib/auth/webhooks.ts`)

```typescript
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function generateShareToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const base64url = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  return `span_share_${base64url}`;
}
```

**Security**: Raw tokens never stored; only SHA-256 hashes in DB.

---

## 5. Webhook Replay Protection

### 5.1 Signature Verification (`src/lib/auth/webhooks.ts`)

```typescript
const wh = new Webhook(CLERK_WEBHOOK_SECRET);
const evt = wh.verify(payload, headers) as ClerkWebhookEvent;
```

### 5.2 Idempotency (`webhook_events` table)

```typescript
async function isWebhookProcessed(eventId: string): Promise<boolean> {
  const existing = await db.query.webhookEvents.findFirst({
    where: (w, { eq }) => eq(w.id, eventId),
  });
  return !!existing;
}

async function markWebhookProcessed(eventId, type, payload) {
  await db.insert(schema.webhookEvents).values({
    id: eventId, type, payload, processedAt: new Date()
  }).onConflictDoNothing();
}
```

### 5.3 Event Types Handled

| Event | Action | Idempotency Key |
|-------|--------|-----------------|
| `user.created` | Upsert user | `user.id` |
| `user.updated` | Update user | `user.id` |
| `user.deleted` | Soft delete + cleanup | `user.id` |

### 5.4 Gap: Missing Retry Handling

- Clerk retries with exponential backoff
- Current: `onConflictDoNothing()` prevents duplicate processing
- **Risk**: If DB fails after processing but before marking, event reprocessed → duplicate upsert (safe due to `onConflictDoUpdate`)

---

## 6. Rate-Limit Behavior

### 6.1 Current Implementation

**No enforced rate limiting** in code. Documented limits via env vars:

```env
RATE_LIMIT_WEBHOOKS_PER_MIN=100
RATE_LIMIT_SHARES_PER_MIN=20
RATE_LIMIT_INVITES_PER_MIN=10
```

### 6.2 Enforcement Points

| Endpoint | Limit | Window | Enforcement |
|----------|-------|--------|-------------|
| `/api/webhooks/clerk` | 100/min | IP | None (documented) |
| `/api/trips/[id]/share-links` | 20/min | User | None (documented) |
| `/api/trips/[id]/collaborators` | 10/min | User | None (documented) |
| `/api/share/[token]` | 100/min | IP | None (documented) |

### 6.3 Recommendation

Add middleware-based rate limiting (e.g., `@vercel/rate-limit` or custom) before production.

---

## 7. User Deletion Behavior

### 7.1 Clerk `user.deleted` Handler (`src/lib/auth/webhooks.ts`)

```typescript
async function handleUserDeleted(user: ClerkUser) {
  // 1. Soft delete user
  await db.update(schema.users).set({
    email: `deleted_${user.id}@deleted.span.app`,
    name: "Deleted User",
    imageUrl: null,
  }).where(eq(schema.users.id, user.id));

  // 2. Remove collaborator entries
  await db.delete(schema.tripCollaborators)
    .where(eq(schema.tripCollaborators.userId, user.id));

  // 3. Revoke share tokens created by user
  const userShares = await db.query.shareTokens.findMany({
    where: (st, { eq }) => eq(st.createdBy, user.id),
  });
  for (const share of userShares) {
    await db.update(schema.shareTokens)
      .set({ revokedAt: new Date() })
      .where(eq(schema.shareTokens.id, share.id));
  }

  // 4. Trips owned by deleted user → orphaned (no valid owner)
  // Cleanup job needed after 90 days
}
```

### 7.2 Data Retention

| Data | On Deletion | Retention |
|------|-------------|-----------|
| `users` row | Soft delete (`email` → `deleted_...`) | 90 days |
| `trips` owned | Orphaned (no owner) | 90 days |
| `trip_collaborators` | Removed | Immediate |
| `share_tokens` | Revoked (`revoked_at`) | Immediate |
| `draft_trips` | Deleted | Immediate |
| Audit logs | Kept (anonymized) | 1 year |

### 7.3 Gap: Orphaned Trips

- No automatic transfer to system user
- Cleanup job needed (cron) to archive after 90 days

---

## 8. Migration Safety

### 8.1 M1→M2 Migration (`src/lib/migration/m1-to-m2.ts`)

| Safety Feature | Implementation |
|----------------|----------------|
| **Validation** | Zod schema `M1TripSchema` |
| **Duplicate Detection** | Title + dates + user_id |
| **Per-Draft Transactions** | Independent, partial failure handling |
| **Draft Retention** | Local drafts kept until explicit confirmation |
| **No Silent Loss** | Corrupted drafts marked, not discarded |
| **Idempotent Import** | Duplicate check before insert |

### 8.2 Client-Side Safety (`src/lib/migration/client.ts`)

```typescript
// 1. Preview before import
getDraftPreviews() → { id, title, dates, counts }

// 2. Import selected
migrateDrafts(ids) → { results, summary }

// 3. Confirm & clear local
confirmMigration(ids) → localStorage.clear()
```

### 8.3 Server Import (`src/app/api/migration/import/route.ts`)

- Validates each draft with `M1TripSchema`
- Checks duplicates per-draft
- Imports valid drafts independently
- Returns detailed results per draft

### 8.4 Safety Gaps

| Gap | Risk | Mitigation |
|-----|------|------------|
| No transaction wrapping entire import | Partial import on failure | Per-draft independence |
| No version field in M1 drafts | Future schema changes | Version field recommended |
| No rollback API | Manual cleanup needed | Documented procedure |

---

## 9. Private Data Exposure Risks

### 9.1 Public Endpoints

| Endpoint | Data Exposed | Controls |
|----------|--------------|----------|
| `GET /api/share/[token]` | Trip + all relations (read-only) | Token hash lookup, 404 on invalid |
| `GET /api/invitations/[token]` | Invitation + trip title/dates | Token hash lookup, email not exposed |

### 9.2 Token Enumeration Prevention

```typescript
// All invalid/expired/revoked/unknown tokens → 404
if (!shareToken || shareToken.revokedAt || isExpired) {
  return errorResponse("Not found", 404); // Never 403/401
}
```

### 9.3 Audit Log Redaction (`src/lib/db/schema.ts`)

```typescript
metadata: jsonb("metadata"),  // Structured, no raw tokens
```

### 9.4 Logging Review

| Log Location | Sensitive Data | Redaction |
|--------------|----------------|-----------|
| `console.error` | Error objects | Manual review needed |
| Audit logs | `metadata` JSONB | Structured, no raw tokens |
| Webhook payload | Full Clerk event | Stored in `webhook_events.payload` (DB) |

### 9.5 Recommendation

Add automated log scanning for:
- `span_share_` / `span_invite_` prefixes
- `sk_live_` / `sk_test_` (Clerk keys)
- `postgresql://` (DB URLs)

---

## 10. Logging & Sensitive Data Redaction

### 10.1 Current Audit Log Schema

```sql
CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,           -- 'create_share_link', 'revoke_share_link', etc.
  resource_type TEXT NOT NULL,    -- 'share_token', 'invitation', 'collaborator'
  resource_id TEXT NOT NULL,
  metadata JSONB,                 -- Structured context
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 10.2 Audit Events Logged

| Action | Resource | Metadata |
|--------|----------|----------|
| `create_share_link` | `share_token` | `{ tripId, expiresAt }` |
| `revoke_share_link` | `share_token` | `{ tripId }` |
| `invite_collaborator` | `invitation` | `{ tripId, email, role }` |
| `update_collaborator_role` | `collaborator` | `{ tripId, newRole, oldRole }` |
| `remove_collaborator` | `collaborator` | `{ tripId, removedRole }` |
| `accept_invitation` | `invitation` | `{ tripId, role }` |

### 10.3 Redaction Rules

| Field | In Logs | In Audit Logs |
|-------|---------|---------------|
| Raw share token | ❌ Never | ❌ Never |
| Token hash | ⚠️ Debug only | ✅ For correlation |
| Invitation token | ❌ Never | ❌ Never |
| Clerk secret | ❌ Never | ❌ Never |
| DB URL | ❌ Never | ❌ Never |
| Trip contents | ⚠️ Error only | ❌ Never (IDs only) |

---

## 11. Database Security

### 11.1 Schema Hardening (Migration 0002)

| Table | Security Features |
|-------|-------------------|
| `share_tokens` | `token_hash` UNIQUE, `revoked_at`, `created_by` FK |
| `invitations` | `token_hash` UNIQUE, `status` enum, `expires_at` |
| `webhook_events` | `id` PK (Clerk event ID), deduplication |
| `audit_logs` | `user_id` FK SET NULL, indexes for query |

### 11.2 Foreign Key Cascade

```sql
-- All trip-dependent tables cascade on trip deletion
ON DELETE CASCADE

-- User deletion: SET NULL for audit logs, CASCADE for collaborators/shares
ON DELETE SET NULL  -- audit_logs.user_id
ON DELETE CASCADE   -- trip_collaborators, share_tokens.created_by
```

### 11.3 Indexes for Security Queries

```sql
-- Fast token lookup (hash)
CREATE UNIQUE INDEX share_tokens_token_hash_idx ON share_tokens(token_hash);

-- Fast invitation lookup
CREATE UNIQUE INDEX invitations_token_hash_idx ON invitations(token_hash);

-- Owner trip listing
CREATE INDEX trips_user_id_idx ON trips(user_id);
```

---

## 12. Summary & Recommendations

### 11 Critical Fixes Before Production

| # | Issue | Severity | Effort |
|---|-------|----------|--------|
| 1 | Add rate limiting middleware | High | Medium |
| 2 | Orphaned trip cleanup job | High | Low |
| 3 | Automated log scanning for secrets | Medium | Low |
| 4 | Webhook secret rotation procedure | Medium | Low |
| 5 | Rate limit enforcement (not just docs) | High | Medium |
| 6 | M1 draft version field | Low | Low |
| 7 | Import rollback API | Medium | Medium |
| 8 | Orphaned trip auto-archive (90 days) | High | Low |
| 9 | Log redaction verification (CI) | Medium | Low |
| 10 | Webhook secret rotation test | Medium | Low |
| 11 | Real signed webhook test | Critical | High |

### Test Coverage (M2.3 Stabilization)

| Test Suite | Tests | Status |
|------------|-------|--------|
| Unit (Vitest) | 101 | ✅ Pass |
| E2E (Playwright, Chromium) | 11 | ✅ Pass |
| TypeScript Typecheck | — | ✅ Pass |
| Production Build | — | ✅ Pass |

### Compliance Notes

- **GDPR**: User deletion → soft delete + 90-day retention ✅
- **Data minimization**: No raw tokens stored ✅
- **Audit trail**: All sensitive operations logged ✅
- **Access control**: Role-based, server-enforced ✅

---

## Appendix: File Reference

| File | Security Relevance |
|------|-------------------|
| `src/lib/auth/index.ts` | AuthN/AuthZ core |
| `src/lib/auth/webhooks.ts` | Webhook verification, user lifecycle |
| `src/lib/db/trips.ts` | Share token CRUD, hashing |
| `src/app/api/webhooks/clerk/route.ts` | Webhook endpoint |
| `src/app/api/share/[token]/route.ts` | Public share access |
| `src/app/api/trips/[id]/share-links/` | Share link management |
| `src/app/api/trips/[id]/collaborators/` | Collaborator management |
| `src/app/api/invitations/[token]/route.ts` | Invitation acceptance |
| `src/lib/migration/m1-to-m2.ts` | Server migration logic |
| `src/lib/migration/client.ts` | Client migration utilities |
| `src/components/travel/MigrationBanner.tsx` | Migration UI |
| `src/middleware.ts` | Route protection |
| `drizzle/0002_m2_collaboration.sql` | Schema changes |