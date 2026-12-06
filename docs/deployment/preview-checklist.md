# Vercel Preview Deployment Checklist

Use this checklist before creating a Preview deployment for M2 provider integrations.

---

## Pre-Deployment Verification

### Local Quality Gates
- [ ] `pnpm lint:check` — Pass (pre-existing warnings documented)
- [ ] `pnpm format:check` — Pass
- [ ] `pnpm typecheck` — Pass
- [ ] `pnpm test` — 189/189 pass
- [ ] `pnpm exec playwright test --project=chromium` — 11/11 pass
- [ ] `pnpm build` — Pass

### Environment Variables (Vercel Dashboard)
Set these **only as secrets** in Preview environment:

| Variable | Preview Value | Notes |
|----------|---------------|-------|
| `RESEARCH_PROVIDER` | `demo` | Default to demo |
| `FLIGHT_PROVIDER` | `demo` | Default to demo |
| `STAY_PROVIDER` | `demo` | Default to demo |
| `CURRENCY_PROVIDER` | `demo` | Default to demo |
| `GEOCODE_PROVIDER` | `demo` | Default to demo |
| `SERPAPI_KEY` | *(empty)* | Add real key only for live testing |
| `DUFFEL_API_TOKEN` | *(empty)* | Add real key only for live testing |
| `AMADEUS_CLIENT_ID` | *(empty)* | Add real key only for live testing |
| `AMADEUS_CLIENT_SECRET` | *(empty)* | Add real key only for live testing |
| `DATABASE_URL` | *(required)* | Neon connection string |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | *(required)* | Clerk keys |
| `CLERK_SECRET_KEY` | *(required)* | |
| `CLERK_WEBHOOK_SECRET` | *(required)* | |
| `NEXT_PUBLIC_APP_URL` | `https://<preview>.vercel.app` | Auto-set by Vercel |

---

## Build Configuration

### vercel.json / next.config.ts
- [ ] Build command: `pnpm build`
- [ ] Output: `.next` (default)
- [ ] Node.js version: 22.x or 24.x (Vercel default)
- [ ] Framework: Next.js (auto-detected)
- [ ] No custom `vercel.json` overriding defaults

### Environment-Specific Config
| Setting | Preview | Production |
|---------|---------|------------|
| Provider flags | `demo` | `demo` (change explicitly) |
| Database | Neon dev branch | Neon main branch |
| Clerk | Preview domain | Production domain |
| Analytics | Disabled | Enabled |

---

## Database Migration

### Before Preview Deploy
- [ ] Run `pnpm drizzle-kit push` against Preview database
- [ ] Verify schema matches `src/lib/db/schema.ts`
- [ ] Seed demo data if needed: `pnpm tsx scripts/seed-demo.ts`

### Migration Commands
```bash
# Generate migration
pnpm drizzle-kit generate

# Apply to Preview database
pnpm drizzle-kit push

# Rollback (if needed)
# 1. Revert migration file
# 2. pnpm drizzle-kit push
```

---

## Clerk Webhook Configuration

### Preview Setup
- [ ] Add Preview URL to Clerk Dashboard → **Redirect URLs**
  - `https://<preview>.vercel.app/*`
- [ ] Add Preview URL to Clerk Dashboard → **Allowed Origins**
- [ ] Configure webhook endpoint: `https://<preview>.vercel.app/api/webhooks/clerk`
- [ ] Set `CLERK_WEBHOOK_SECRET` from Clerk Dashboard → **Webhooks** → **Signing Secret**

### Test Webhook
```bash
# From Clerk Dashboard → Webhooks → Testing
# Send test event: user.created
# Verify 200 response in Vercel function logs
```

---

## Provider Verification (Optional — for live testing only)

### SerpApi (Research)
- [ ] Add `SERPAPI_KEY` to Preview environment
- [ ] Set `RESEARCH_PROVIDER=serpapi`
- [ ] Deploy and test `/research` page
- [ ] Verify "Live research" badge appears
- [ ] Check browser console for no API key leaks

### Duffel (Flights)
- [ ] Add `DUFFEL_API_TOKEN` to Preview environment
- [ ] Set `FLIGHT_PROVIDER=duffel`
- [ ] Deploy and test `/search/flights`
- [ ] Verify live flight offers appear

### Amadeus (Stays)
- [ ] Add `AMADEUS_CLIENT_ID` + `AMADEUS_CLIENT_SECRET`
- [ ] Set `STAY_PROVIDER=amadeus`
- [ ] Deploy and test `/search/stays`
- [ ] Verify live hotel offers appear

---

## Post-Deployment Verification

### Automated Checks (Vercel)
- [ ] Build succeeds
- [ ] No TypeScript errors
- [ ] No ESLint/Biome errors (warnings OK if documented)

### Manual Smoke Tests
Visit `https://<preview>.vercel.app` and verify:

| Page | Test |
|------|------|
| `/` | Hero loads, globe renders, navigation works |
| `/explore` | Destinations load, search works |
| `/research` | Search works (demo), results display, save button works |
| `/search/flights` | Search works (demo), results display |
| `/search/stays` | Search works (demo), results display |
| `/tools/currency` | Converter works (Frankfurter or demo) |
| `/trips/new` | Wizard completes all steps (demo mode) |
| `/trips/[id]` | Timeline displays after creation |

### Accessibility
- [ ] Tab navigation works on all pages
- [ ] Focus visible on all interactive elements
- [ ] Form labels present
- [ ] Heading hierarchy correct (h1 → h2 → h3)
- [ ] Screen reader announces live regions

### Performance
- [ ] LCP < 2.5s (globe lazy-loads)
- [ ] CLS < 0.1 (reserved space for 3D)
- [ ] No console errors (except known warnings)
- [ ] No hydration mismatches

### Security
- [ ] No API keys in browser network tab
- [ ] CSP headers present (if configured)
- [ ] Clerk auth redirects work
- [ ] Demo mode blocks DB writes

---

## Rollback Procedure

If Preview deployment has issues:

```bash
# 1. Revert to demo providers in Vercel Dashboard
# Environment Variables → Edit → Set all PROVIDER vars to "demo"
# Save → Redeploy

# 2. Or rollback to previous deployment
# Vercel Dashboard → Deployments → Previous → Promote to Preview

# 3. Verify rollback
curl -f https://<preview>.vercel.app/research
# Should show "Demo research" badge
```

---

## Production Deployment (Separate Authorization Required)

### Additional Checks for Production
- [ ] All Preview checks pass
- [ ] Real provider keys added to Production environment
- [ ] Production database branch (Neon main)
- [ ] Clerk Production domain configured
- [ ] Analytics enabled
- [ ] Rate limiting monitored
- [ ] Error tracking (Sentry/LogRocket) configured
- [ ] Database backups enabled
- [ ] Rollback tested in Preview first

### Production Rollback
```bash
# 1. Vercel Dashboard → Deployments → Previous → Promote to Production
# OR
# 2. Set all PROVIDER vars to "demo" → Redeploy
# 3. Verify at production URL
```

---

## Contacts & Escalation

| Issue | Contact |
|-------|---------|
| Build failures | Platform team |
| Database migration | Backend lead |
| Clerk auth issues | Auth owner |
| Provider API limits | Respective provider support |
| Vercel deployment | Vercel support / Platform team |

---

## Sign-off

| Role | Name | Date | Status |
|------|------|------|--------|
| Developer | | | ☐ |
| Tech Lead | | | ☐ |
| Security Review | | | ☐ |
| Product Owner | | | ☐ |

---

## Appendix: Quick Reference

### Environment Variable Summary
```env
# All providers default to demo
FLIGHT_PROVIDER=demo
STAY_PROVIDER=demo
CURRENCY_PROVIDER=demo
RESEARCH_PROVIDER=demo
GEOCODE_PROVIDER=demo

# Add real keys ONLY for live testing
# SERPAPI_KEY=
# DUFFEL_API_TOKEN=
# AMADEUS_CLIENT_ID=
# AMADEUS_CLIENT_SECRET=

# Required for auth + persistence
DATABASE_URL=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
CLERK_WEBHOOK_SECRET=
NEXT_PUBLIC_APP_URL=
```

### Useful Commands
```bash
# Local dev
pnpm dev

# Full CI
pnpm ci

# Database
pnpm drizzle-kit push
pnpm drizzle-kit studio

# Deploy Preview
vercel

# Deploy Production (authorized only)
vercel --prod

# Check deployment
vercel ls
vercel inspect <deployment-url>
```