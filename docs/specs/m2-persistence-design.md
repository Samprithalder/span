# M2: Persistence Design — Span Trip Planning Application

## Overview

This document defines the persistence layer design for the Span trip planning application, extending M1's localStorage-based demo mode with a production-ready database-backed persistence layer while maintaining full backward compatibility with M1's demo mode.

---

## 1. Database Choice

**Selected: PostgreSQL on Vercel Postgres (or Neon/Neon Serverless)**

### Rationale
- **Vercel-native**: Native integration with Vercel deployments, zero-config provisioning
- **Serverless-ready**: Neon Serverless scales to zero, handles connection pooling automatically
- **TypeScript-first**: Works seamlessly with Prisma/Drizzle ORM and Zod validation
- **Cost-effective**: Generous free tier, pay-per-use scaling
- **Edge-compatible**: Works with Vercel Edge Functions via HTTP driver
- **No vendor lock-in**: Standard PostgreSQL, easy to migrate

### Alternatives Considered
| Database | Pros | Cons | Decision |
|----------|------|------|----------|
| **Vercel Postgres / Neon** | Native Vercel, serverless, TypeScript-native | Vendor-specific | **Selected** |
| **Supabase (PostgreSQL)** | Full auth + DB, realtime | Extra auth complexity | Backup option |
| **PlanetScale (MySQL)** | Branching, serverless | MySQL dialect differences | Not preferred |
| **Turso (libSQL)** | SQLite-based, edge-ready | Limited ecosystem | Future consideration |
| **Self-hosted PostgreSQL** | Full control | DevOps overhead | Not for M2 |

---

## 2. Authentication Choice

**Selected: Clerk (or Better Auth as fallback)**

### Rationale
- **Next.js App Router native**: Middleware support, server components compatible
- **Vercel-integrated**: One-click deploy, edge-compatible
- **User management built-in**: Dashboard, MFA, organizations, SSO
- **Edge-compatible**: Works with Vercel Edge Functions
- **TypeScript-first**: Full type safety with Clerk's React hooks

### Fallback: Better Auth
If Clerk unavailable or over budget:
- Self-hosted, open-source
- Works with any DB via Drizzle/Prisma
- More control, but requires auth infrastructure

### Auth Configuration
```env
# Clerk (primary)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
CLERK_WEBHOOK_SECRET=

# Better Auth fallback
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000
```

---

## 3. Database Schema Design

### Core Tables

```sql
-- Users (managed by Clerk/Better Auth)
CREATE TABLE users (
  id TEXT PRIMARY KEY,              -- Clerk/Better Auth user ID
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trips
CREATE TABLE trips (
  id TEXT PRIMARY KEY,              -- UUID v7 or nanoid
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  cover_image TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  status TEXT NOT NULL DEFAULT 'planning' CHECK (status IN ('draft','planning','confirmed','in-progress','completed','cancelled')),
  base_currency CHAR(3) NOT NULL DEFAULT 'USD',
  local_currency CHAR(3) NOT NULL DEFAULT 'EUR',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  share_token TEXT UNIQUE,
  share_expires_at TIMESTAMPTZ
);

-- Destinations (trip stops)
CREATE TABLE destinations (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,           -- Order in trip
  city TEXT NOT NULL,
  country TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  timezone TEXT NOT NULL,
  arrival_date DATE NOT NULL,
  departure_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Transport (flights, trains, etc.)
CREATE TABLE transports (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('flight','train','bus','car','ferry','transfer')),
  from_location TEXT NOT NULL,
  to_location TEXT NOT NULL,
  departure TIMESTAMPTZ NOT NULL,
  arrival TIMESTAMPTZ NOT NULL,
  provider TEXT,
  reference TEXT,
  flight_data JSONB,                    -- Full flight data if flight
  deep_link TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Accommodations
CREATE TABLE accommodations (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  property_id TEXT NOT NULL,
  property_name TEXT NOT NULL,
  room_id TEXT NOT NULL,
  room_name TEXT NOT NULL,
  check_in TIMESTAMPTZ NOT NULL,
  check_out TIMESTAMPTZ NOT NULL,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  total_price_cents INTEGER NOT NULL,    -- Price in cents
  currency CHAR(3) NOT NULL,
  confirmation TEXT,
  deep_link TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Activities/Itinerary Items
CREATE TABLE activities (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day INTEGER NOT NULL CHECK (day > 0),
  title TEXT NOT NULL,
  description TEXT,
  start_time TIME,              -- HH:MM format
  end_time TIME,
  location TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  type TEXT NOT NULL CHECK (type IN ('sightseeing','dining','experience','transfer','free-time','meeting','other')),
  cost_cents INTEGER,           -- Price in cents
  currency CHAR(3),
  booking_ref TEXT,
  deep_link TEXT,
  research_ids TEXT[],          -- Array of research IDs
  notes TEXT,
  day_position INTEGER DEFAULT 0,  -- Order within day
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Research Items
CREATE TABLE research_items (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  source TEXT NOT NULL,
  snippet TEXT,
  type TEXT NOT NULL CHECK (type IN ('article','guide','forum','video','official','blog','review')),
  retrieved_at TIMESTAMPTZ NOT NULL,
  saved_at TIMESTAMPTZ DEFAULT NOW(),
  tags TEXT[],
  day INTEGER CHECK (day > 0),
  is_verified BOOLEAN DEFAULT FALSE,
  confidence REAL DEFAULT 0.5,
  domain TEXT,
  author TEXT,
  reading_time INTEGER,          -- Minutes
  image_url TEXT
);

-- Currency Preferences
CREATE TABLE currency_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  base_currency CHAR(3) NOT NULL DEFAULT 'USD',
  local_currency CHAR(3) NOT NULL DEFAULT 'EUR',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trip Collaborators
CREATE TABLE trip_collaborators (
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner','editor','viewer')) DEFAULT 'viewer',
  invited_at TIMESTAMPTZ DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  PRIMARY KEY (trip_id, user_id)
);

-- Share Tokens
CREATE TABLE share_tokens (
  token TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Draft Trips (localStorage fallback)
CREATE TABLE draft_trips (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ GENERATED ALWAYS AS (created_at + INTERVAL '30 days') STORED
);
```

### Indexes
```sql
-- Trip indexes
CREATE INDEX idx_trips_user_id ON trips(user_id);
CREATE INDEX idx_trips_status ON trips(status);
CREATE INDEX idx_trips_share_token ON trips(share_token);
CREATE INDEX idx_trips_created_at ON trips(created_at DESC);

-- Destination indexes
CREATE INDEX idx_destinations_trip_id ON destinations(trip_id);
CREATE INDEX idx_destinations_position ON destinations(trip_id, position);

-- Transport indexes
CREATE INDEX idx_transports_trip_id ON transports(trip_id);
CREATE INDEX idx_transports_departure ON transports(departure);

-- Activity indexes
CREATE INDEX idx_activities_trip_id ON activities(trip_id);
CREATE INDEX idx_activities_day ON activities(trip_id, day, day_position);

-- Research indexes
CREATE INDEX idx_research_trip_id ON research_items(trip_id);
CREATE INDEX idx_research_day ON research_items(trip_id, day);

-- Draft trips
CREATE INDEX idx_draft_trips_user_id ON draft_trips(user_id);
CREATE INDEX idx_draft_trips_expires ON draft_trips(expires_at);
```

---

## 4. User Model

```typescript
// lib/domain/user.ts
export const UserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string().optional(),
  imageUrl: z.string().url().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type User = z.infer<typeof UserSchema>;

// Clerk user shape (from auth)
export interface ClerkUser {
  id: string;
  emailAddresses: Array<{ emailAddress: string }>;
  firstName: string | null;
  lastName: string | null;
  imageUrl: string;
}
```

---

## 5. Trip Model (Extended)

```typescript
// lib/domain/trip.ts (extended)
export const TripDestinationSchema = z.object({
  id: z.string(),
  tripId: z.string(),
  position: z.number().int().min(0),
  city: z.string(),
  country: z.string(),
  coordinates: z.object({
    lat: z.number(),
    lng: z.number(),
  }),
  arrivalDate: z.string().date(),
  departureDate: z.string().date(),
  timezone: z.string(),
  notes: z.string().optional(),
});

export const TripTransportSchema = z.object({
  id: z.string(),
  tripId: z.string(),
  type: z.enum(["flight", "train", "bus", "car", "ferry", "transfer"]),
  from: z.string(),
  to: z.string(),
  departure: z.string().datetime(),
  arrival: z.string().datetime(),
  provider: z.string().optional(),
  reference: z.string().optional(),
  flightData: FlightOfferSchema.optional(),
  deepLink: z.string().url().optional(),
  notes: z.string().optional(),
});

export const TripAccommodationSchema = z.object({
  id: z.string(),
  tripId: z.string(),
  propertyId: z.string(),
  propertyName: z.string(),
  roomId: z.string(),
  roomName: z.string(),
  checkIn: z.string().datetime(),
  checkOut: z.string().datetime(),
  address: z.string(),
  coordinates: z.object({ lat: z.number(), lng: z.number() }),
  totalPrice: z.object({ amount: z.number().int(), currency: z.string().length(3) }),
  confirmation: z.string().optional(),
  deepLink: z.string().url().optional(),
  notes: z.string().optional(),
});

export const TripActivitySchema = z.object({
  id: z.string(),
  tripId: z.string(),
  day: z.number().int().min(1),
  dayPosition: z.number().int().min(0).default(0),
  title: z.string(),
  description: z.string().optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  location: z.string().optional(),
  coordinates: z.object({ lat: z.number(), lng: z.number() }).optional(),
  type: z.enum(["sightseeing", "dining", "experience", "transfer", "free-time", "meeting", "other"]),
  cost: z.object({ amount: z.number().int(), currency: z.string().length(3) }).optional(),
  bookingRef: z.string().optional(),
  deepLink: z.string().url().optional(),
  researchIds: z.array(z.string()).default([]),
  notes: z.string().optional(),
  dayPosition: z.number().int().min(0).default(0),
});

export const TripResearchSchema = z.object({
  id: z.string(),
  tripId: z.string(),
  title: z.string(),
  url: z.string().url(),
  source: z.string(),
  snippet: z.string(),
  type: z.enum(["article", "guide", "forum", "video", "official", "blog", "review"]),
  retrievedAt: z.string().datetime(),
  savedAt: z.string().datetime(),
  tags: z.array(z.string()).default([]),
  day: z.number().int().min(1).optional(),
  isVerified: z.boolean().default(false),
  confidence: z.number().min(0).max(1).default(0.5),
  domain: z.string().optional(),
  author: z.string().optional(),
  readingTime: z.number().int().min(0).optional(),
  imageUrl: z.string().url().optional(),
});

export const TripCurrencySchema = z.object({
  baseCurrency: z.string().length(3),
  localCurrency: z.string().length(3),
  rate: CurrencyConvertResultSchema.optional(),
  lastUpdated: z.string().datetime().optional(),
});

export const TripSchema = z.object({
  id: z.string(),
  userId: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  coverImage: z.string().url().optional(),
  startDate: z.string().date(),
  endDate: z.string().date(),
  timezone: z.string(),
  status: z.enum(["draft", "planning", "confirmed", "in-progress", "completed", "cancelled"]),
  destinations: z.array(TripDestinationSchema),
  transport: z.array(TripTransportSchema),
  accommodations: z.array(TripAccommodationSchema),
  activities: z.array(TripActivitySchema),
  research: z.array(TripResearchSchema),
  currency: TripCurrencySchema,
  collaborators: z.array(z.object({
    id: z.string(),
    name: z.string(),
    email: z.string().email(),
    role: z.enum(["owner", "editor", "viewer"]),
  })).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  shareToken: z.string().optional(),
  shareExpiresAt: z.string().datetime().optional(),
});

export type TripDestination = z.infer<typeof TripDestinationSchema>;
export type TripTransport = z.infer<typeof TripTransportSchema>;
export type TripAccommodation = z.infer<typeof TripAccommodationSchema>;
export type TripActivity = z.infer<typeof TripActivitySchema>;
export type TripResearch = z.infer<typeof TripResearchSchema>;
export type TripCurrency = z.infer<typeof TripCurrencySchema>;
export type Trip = z.infer<typeof TripSchema>;
```

---

## 6. Saved Flights, Stays, Research, Currency Preferences

### Saved Flights
```typescript
// Extends FlightOfferSchema with trip reference
export const SavedFlightSchema = TripTransportSchema.extend({
  tripId: z.string(),
  savedAt: z.string().datetime(),
});
```

### Saved Stays
```typescript
export const SavedStaySchema = TripAccommodationSchema.extend({
  tripId: z.string(),
  savedAt: z.string().datetime(),
});
```

### Saved Research
```typescript
export const SavedResearchSchema = TripResearchSchema.extend({
  tripId: z.string(),
  day: z.number().int().min(1).optional(),
});
```

### Currency Preferences
```typescript
export const CurrencyPreferenceSchema = z.object({
  userId: z.string(),
  baseCurrency: z.string().length(3),
  localCurrency: z.string().length(3),
  updatedAt: z.string().datetime(),
});
```

---

## 7. Ownership & Authorization Rules

```typescript
// lib/auth/authorization.ts

export type TripRole = "owner" | "editor" | "viewer";

export const TRIP_PERMISSIONS: Record<TripRole, string[]> = {
  owner: ["read", "write", "delete", "share", "manage_collaborators", "delete_trip"],
  editor: ["read", "write", "share"],
  viewer: ["read"],
};

export function canUserAccessTrip(
  userId: string,
  trip: Trip,
  requiredPermission: keyof typeof TRIP_PERMISSIONS.owner[0]
): boolean {
  if (trip.userId === userId) return true;
  const collaborator = trip.collaborators.find(c => c.id === userId);
  if (!collaborator) return false;
  return TRIP_PERMISSIONS[collaborator.role].includes(requiredPermission);
}

export function canEditTrip(userId: string, trip: Trip): boolean {
  return canUserAccessTrip(userId, trip, "write");
}

export function canDeleteTrip(userId: string, trip: Trip): boolean {
  return canUserAccessTrip(userId, trip, "delete_trip");
}

export function canShareTrip(userId: string, trip: Trip): boolean {
  return canUserAccessTrip(userId, trip, "share");
}

export function getUserTripRole(userId: string, trip: Trip): TripRole | null {
  if (trip.userId === userId) return "owner";
  const collaborator = trip.collaborators.find(c => c.id === userId);
  return collaborator?.role ?? null;
}
```

---

## 8. Database Choice: Vercel Postgres (Neon)

```typescript
// lib/db/client.ts
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';

export const sql = neon(process.env.DATABASE_URL!);
export const db = drizzle(sql);

// Or with Prisma
// import { PrismaClient } from '@prisma/client';
// export const prisma = new PrismaClient();
```

### Environment Variables
```env
# Database (Vercel Postgres / Neon)
DATABASE_URL=postgresql://user:pass@ep-xxx.region.aws.neon.tech/dbname?sslmode=require

# Auth (Clerk)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
CLERK_WEBHOOK_SECRET=

# Providers (optional)
FLIGHT_PROVIDER=demo
STAY_PROVIDER=demo
CURRENCY_PROVIDER=frankfurter
RESEARCH_PROVIDER=serpapi
GEOCODE_PROVIDER=maplibre

# Real provider credentials (when not demo)
DUFFEL_API_TOKEN=
AMADEUS_CLIENT_ID=
AMADEUS_CLIENT_SECRET=
BOOKING_AFFILIATE_ID=
BOOKING_API_KEY=
SERPAPI_KEY=
MAPTILER_KEY=
```

---

## 9. Authentication Choice: Clerk

```typescript
// lib/auth/server.ts
import { auth } from "@clerk/nextjs/server";

export async function getCurrentUser() {
  const { userId } = await auth();
  if (!userId) return null;
  
  // Sync user to DB
  const user = await db.users.upsert({
    where: { id: userId },
    create: { id: userId },
    update: {},
  });
  return user;
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}
```

```typescript
// middleware.ts
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isProtectedRoute = createRouteMatcher([
  "/trips(.*)",
  "/api/trips(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) await auth.protect();
});

export const config = {
  matcher: ["/((?!.+\\.[\\w]+$|_next).*)", "/", "/(api|trpc)(.*)"],
};
```

---

## 10. Migration Strategy

### 1. Initial Migration (v1)
```sql
-- migrations/0001_initial.sql
-- All tables from schema above
-- Enable RLS if using Supabase
```

### 2. M2 Migration (M1 → M2)
```sql
-- migrations/0002_m1_to_m2.sql
-- Add user_id to trips table
ALTER TABLE trips ADD COLUMN user_id TEXT REFERENCES users(id);

-- Backfill existing demo trips to first user or demo user
-- Create demo user if none exists
INSERT INTO users (id, email, name) 
VALUES ('demo-user', 'demo@span.app', 'Demo User')
ON CONFLICT (id) DO NOTHING;

UPDATE trips SET user_id = 'demo-user' WHERE user_id IS NULL;

ALTER TABLE trips ALTER COLUMN user_id SET NOT NULL;
```

### 3. LocalStorage Migration
```typescript
// lib/db/migration.ts
export async function migrateLocalStorageToDb(userId: string) {
  const trips = JSON.parse(localStorage.getItem("span-trips") || "[]");
  for (const trip of trips) {
    await db.trips.create({
      data: {
        ...trip,
        userId,
        createdAt: new Date(trip.createdAt),
        updatedAt: new Date(trip.updatedAt),
      },
    });
  }
  localStorage.removeItem("span-trips");
}
```

---

## 11. Offline/localStorage Fallback

```typescript
// lib/db/localStorage.ts
export const localStorageDB = {
  trips: {
    getAll: () => JSON.parse(localStorage.getItem("span-trips") || "[]"),
    save: (trips: Trip[]) => localStorage.setItem("span-trips", JSON.stringify(trips)),
    get: (id: string) => JSON.parse(localStorage.getItem("span-trips") || "[]").find(t => t.id === id),
    save: (trip: Trip) => {
      const trips = JSON.parse(localStorage.getItem("span-trips") || "[]");
      const idx = trips.findIndex(t => t.id === trip.id);
      if (idx >= 0) trips[idx] = trip;
      else trips.unshift(trip);
      localStorage.setItem("span-trips", JSON.stringify(trips));
    },
    delete: (id: string) => {
      const trips = JSON.parse(localStorage.getItem("span-trips") || "[]").filter(t => t.id !== id);
      localStorage.setItem("span-trips", JSON.stringify(trips));
    },
  },
  drafts: {
    get: (userId: string) => JSON.parse(localStorage.getItem(`span-draft-${userId}`) || "null"),
    save: (userId: string, data: TripCreateParams) => 
      localStorage.setItem(`span-draft-${userId}`, JSON.stringify(data)),
    clear: (userId: string) => localStorage.removeItem(`span-draft-${userId}`),
  },
};
```

### Reconciliation Strategy
```typescript
// lib/db/reconcile.ts
export async function reconcileOfflineChanges(userId: string) {
  const drafts = localStorageDB.drafts.get(userId);
  if (!drafts) return;

  for (const draft of drafts) {
    try {
      await createTripServer({ ...draft, userId });
      localStorage.removeItem(`span-draft-${userId}-${draft.id}`);
    } catch (err) {
      console.error("Failed to sync draft:", err);
    }
  }
}
```

---

## 12. Environment Variables

```env
# =============================================================================
# DATABASE (Required for M2)
# =============================================================================
DATABASE_URL=postgresql://user:pass@ep-xxx.region.aws.neon.tech/dbname?sslmode=require

# =============================================================================
# AUTHENTICATION (Clerk)
# =============================================================================
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
CLERK_WEBHOOK_SECRET=

# =============================================================================
# PROVIDER SELECTION (optional — defaults to demo)
# =============================================================================
FLIGHT_PROVIDER=demo
STAY_PROVIDER=demo
CURRENCY_PROVIDER=frankfurter
RESEARCH_PROVIDER=serpapi
GEOCODE_PROVIDER=maplibre

# =============================================================================
# REAL PROVIDER CREDENTIALS (required when provider != demo)
# =============================================================================
DUFFEL_API_TOKEN=
AMADEUS_CLIENT_ID=
AMADEUS_CLIENT_SECRET=
BOOKING_AFFILIATE_ID=
BOOKING_API_KEY=
SERPAPI_KEY=
MAPTILER_KEY=

# =============================================================================
# APP CONFIGURATION
# =============================================================================
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
CLERK_WEBHOOK_SECRET=
```

---

## 13. Test Strategy

### Unit Tests (Vitest)
```typescript
// tests/db/trips.test.ts
describe("Trip CRUD", () => {
  it("creates a trip with valid data", async () => {
    const trip = await createTrip({ userId: "user-1", title: "Test Trip", ... });
    expect(trip.id).toBeDefined();
    expect(trip.title).toBe("Test Trip");
  });

  it("rejects invalid trip data", async () => {
    await expect(createTrip({ userId: "user-1", title: "" }))
      .rejects.toThrow("Trip title is required");
  });

  it("enforces ownership", async () => {
    const trip = await createTrip({ userId: "user-1", ... });
    await expect(updateTrip("user-2", trip.id, { title: "Hack" }))
      .rejects.toThrow("UNAUTHORIZED");
  });
});
```

### Integration Tests (Playwright)
```typescript
// tests/e2e/persistence.test.ts
test("complete trip creation flow", async ({ page }) => {
  await page.goto("/trips/new");
  await page.fill('[name="title"]', "E2E Test Trip");
  await page.fill('[name="startDate"]', "2026-06-01");
  await page.fill('[name="endDate"]', "2026-06-10");
  await page.click('button:has-text("Continue")');
  await page.fill('input[placeholder*="destination"]', "Tokyo, Japan");
  await page.click('button:has-text("Add")');
  await page.click('button:has-text("Continue")');
  await page.click('button:has-text("Create Trip")');
  await expect(page).toHaveURL(/\/trips\/trip-/);
});

test("trip persistence across reload", async ({ page }) => {
  // Create trip, reload, verify data persists
});
```

### Edge Case Tests
```typescript
test("handles corrupted localStorage draft", async () => {
  localStorage.setItem("span-draft-user-1", "invalid json");
  await expect(recoverDraft("user-1")).resolves.toBeNull();
});

test("handles corrupted trip data in localStorage", async () => {
  localStorage.setItem("span-trips", "invalid json");
  const trips = await getTripsLocal("user-1");
  expect(trips).toEqual([]);
});

test("recovers offline draft on reconnect", async () => {
  // Simulate offline → online
});
```

---

## 14. Rollback Strategy

### Database Rollback
```bash
# Vercel CLI
vercel rollback <deployment-url>

# Or SQL migration rollback
# migration down scripts in /migrations/*.down.sql
```

### Feature Flags for Gradual Rollout
```typescript
// lib/flags/persistence.ts
export const persistenceFlags = {
  enableDbPersistence: process.env.ENABLE_DB_PERSISTENCE === "true",
  enableOfflineSync: process.env.ENABLE_OFFLINE_SYNC === "true",
  enableRealTimeSync: process.env.ENABLE_REALTIME_SYNC === "true",
};
```

### Emergency Rollback Procedure
```bash
# 1. Disable feature flag
vercel env add ENABLE_DB_PERSISTENCE false

# 2. Rollback deployment
vercel rollback <deployment-url>

# 3. Verify demo mode still works
curl -f https://span.app/ | grep "Plan trips visually"
```

---

## Test Strategy Summary

| Test Type | Tool | Coverage Target | When |
|-----------|------|-----------------|------|
| Unit | Vitest | >80% domain logic | Every PR |
| Integration | Vitest + Testcontainers | DB layer | CI |
| E2E | Playwright | Critical flows | CI + Pre-deploy |
| Accessibility | Playwright + axe | All pages | CI |
| Performance | Lighthouse CI | Core Web Vitals | PR |

### CI Pipeline
```yaml
# .github/workflows/ci.yml
jobs:
  lint: biome check
  typecheck: tsc --noEmit
  test: vitest run --coverage
  e2e: playwright test
  build: next build
```

---

## Summary

This design provides:
- ✅ **Database**: Vercel Postgres (Neon) - zero-config, serverless
- ✅ **Auth**: Clerk (with Better Auth fallback)
- ✅ **Full schema**: Users, trips, destinations, transport, stays, activities, research, collaborators
- ✅ **AuthZ**: Role-based (owner/editor/viewer) with clear permissions
- ✅ **Migration**: M1→M2 with localStorage fallback
- ✅ **Offline**: localStorage draft + reconciliation
- ✅ **Env**: All env vars documented
- ✅ **Tests**: Unit, integration, E2E, a11y
- ✅ **Rollback**: Feature flags + Vercel rollback

No real provider dependencies required for M2 — demo mode remains fully functional.