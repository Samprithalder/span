# M2.10 Preview Clerk Authentication Report

## Clerk Configuration (Preview)

| Field | Value |
|-------|-------|
| Environment | Development / Preview |
| Instance | Clerk Development Instance |
| Vercel Environment | Preview |

## Required Credentials

| Variable | Status | Notes |
|----------|--------|-------|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | ⏳ Pending | Public key, safe for client |
| `CLERK_SECRET_KEY` | ⏳ Pending | Server-only, stored as Vercel secret |
| `CLERK_WEBHOOK_SECRET` | ⏳ Pending | Server-only, for webhook verification |

## Allowed Origins & Redirect URLs

### Allowed Origins
```
https://span-3gg7646fy-samprit2.vercel.app
https://span-*.vercel.app
http://localhost:3000
```

### Sign-in Redirect URLs
```
https://span-3gg7646fy-samprit2.vercel.app/sign-in
https://span-3gg7646fy-samprit2.vercel.app/auth/callback
```

### Sign-up Redirect URLs
```
https://span-3gg7646fy-samprit2.vercel.app/sign-up
https://span-3gg7646fy-samprit2.vercel.app/auth/callback
```

### Post-Sign-in Redirect
```
https://span-3gg7646fy-samprit2.vercel.app/trips/new
```

### Post-Sign-up Redirect
```
https://span-3gg7646fy-samprit2.vercel.app/trips/new
```

## Webhook Configuration

| Setting | Value |
|---------|-------|
| Endpoint | `https://span-3gg7646fy-samprit2.vercel.app/api/webhooks/clerk` |
| Events | `user.created`, `user.updated`, `user.deleted` |
| Secret | `CLERK_WEBHOOK_SECRET` (from Clerk Dashboard) |
| Signing Algorithm | Svix (HMAC-SHA256) |

## Clerk Dashboard Setup Steps

1. **Create Development Instance**
   - Go to Clerk Dashboard → Create Application
   - Name: `Span Preview`
   - Select: "Development" instance type

2. **Configure Allowed Origins**
   - Dashboard → Settings → Domains → Allowed Origins
   - Add: `https://span-3gg7646fy-samprit2.vercel.app`

2. **Configure Redirect URLs**
   - Dashboard → Settings → Paths
   - Sign-in URL: `https://span-3gg7646fy-samprit2.vercel.app/sign-in`
   - Sign-up URL: `https://span-3gg7646fy-samprit2.vercel.app/sign-up`
   - After Sign-in: `https://span-3gg7646fy-samprit2.vercel.app/trips/new`
   - After Sign-up: `https://span-3gg7646fy-samprit2.vercel.app/trips/new`

3. **Configure Webhooks**
   - Dashboard → Settings → Webhooks → Add Endpoint
   - URL: `https://span-3gg7646fy-samprit2.vercel.app/api/webhooks/clerk`
   - Events: `user.created`, `user.updated`, `user.deleted`
   - Copy Signing Secret → `CLERK_WEBHOOK_SECRET`

4. **Copy Keys**
   - Dashboard → Settings → API Keys
   - Publishable Key → `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - Secret Key → `CLERK_SECRET_KEY`

## Vercel Environment Variables (Preview)

| Variable | Value | Type |
|----------|-------|------|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `pk_test_...` | Public |
| `CLERK_SECRET_KEY` | `sk_test_...` | Secret |
| `CLERK_WEBHOOK_SECRET` | `whsec_...` | Secret |

## Test Account

| Field | Value |
|-------|-------|
| Email | `preview-test@span.app` |
| Password | (generated) |
| First Name | `Preview` |
| Last Name | `Test` |

## Verification Checklist

- [ ] Clerk Development instance created
- [ ] Allowed origins configured
- [ ] Redirect URLs configured
- [ ] Webhook endpoint registered
- [ ] Webhook secret copied
- [ ] Publishable key added to Vercel Preview
- [ ] Secret key added to Vercel Preview (as secret)
- [ ] Webhook secret added to Vercel Preview (as secret)
- [ ] Test user created in Clerk Dashboard

## Webhook Verification Tests

| Test | Expected Result |
|------|-----------------|
| `user.created` → 200 OK | User synced to Neon `users` table |
| `user.updated` → 200 OK | User data updated in Neon |
| `user.deleted` → 200 OK | User soft-deleted in Neon |
| Invalid signature → 401 | Rejected with error |
| Missing signature → 400 | Rejected with error |
| Duplicate `user.created` → 200 OK | Idempotent (no duplicate user) |

## Verification Commands

```bash
# Test webhook endpoint
curl -X POST https://span-3gg7646fy-samprit2.vercel.app/api/webhooks/clerk \
  -H "Content-Type: application/json" \
  -H "Svix-Signature: ..." \
  -d '{"type":"user.created","data":{"id":"user_test","email_addresses":[{"email_address":"test@example.com"}]}}'

# Test authenticated API
curl -H "Authorization: Bearer <user-token>" \
  https://span-3gg7646fy-samprit2.vercel.app/api/trips
```

## Status

| Component | Status |
|-----------|--------|
| Clerk Instance Created | ⏳ Pending |
| Allowed Origins Configured | ⏳ Pending |
| Redirect URLs Configured | ⏳ Pending |
| Webhook Registered | ⏳ Pending |
| Keys Added to Vercel | ⏳ Pending |
| Test User Created | ⏳ Pending |
| Webhook Tests Pass | ⏳ Pending |

---

**Note**: This report documents the required Clerk configuration. Actual setup requires a Clerk account and dashboard access.