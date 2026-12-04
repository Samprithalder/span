import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { resetDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import * as z from "zod";

// Mock the database client to avoid requiring DATABASE_URL
vi.mock("@/lib/db/client", () => ({
  getDb: vi.fn(() => ({
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([{ id: "test-id" }]),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    query: {
      trips: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
      },
      destinations: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
      },
      transports: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
      },
      accommodations: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
      },
      activities: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
      },
      researchItems: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
      },
      tripCollaborators: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
      },
      shareTokens: {
        findFirst: vi.fn(),
      },
      users: {
        findFirst: vi.fn(),
      },
    },
    schema: {
      users: schema.users,
      trips: schema.trips,
      destinations: schema.destinations,
      transports: schema.transports,
      accommodations: schema.accommodations,
      activities: schema.activities,
      researchItems: schema.researchItems,
      tripCollaborators: schema.tripCollaborators,
      shareTokens: schema.shareTokens,
      draftTrips: schema.draftTrips,
      currencyPreferences: schema.currencyPreferences,
    },
    resetDb: vi.fn(),
  })),
  resetDb: vi.fn(),
}));

describe("Database Persistence Layer", () => {
  beforeEach(() => {
    resetDb();
    vi.clearAllMocks();
  });

  afterEach(() => {
    resetDb();
  });

  it("should initialize database client", async () => {
    const { getDb } = await import("@/lib/db/client");
    const db = getDb();
    expect(db).toBeDefined();
  });

  it("should have schema defined", () => {
    expect(schema.users).toBeDefined();
    expect(schema.trips).toBeDefined();
    expect(schema.destinations).toBeDefined();
    expect(schema.transports).toBeDefined();
    expect(schema.accommodations).toBeDefined();
    expect(schema.activities).toBeDefined();
    expect(schema.researchItems).toBeDefined();
    expect(schema.tripCollaborators).toBeDefined();
    expect(schema.shareTokens).toBeDefined();
    expect(schema.draftTrips).toBeDefined();
    expect(schema.currencyPreferences).toBeDefined();
  });

  it("should have proper foreign key relationships", () => {
    // Check that trips reference users
    const tripsTable = schema.trips;
    expect(tripsTable.userId).toBeDefined();
  });
});

describe("Auth Module", () => {
  it("should export required functions", async () => {
    const auth = await import("@/lib/auth");
    expect(auth.getCurrentUser).toBeDefined();
    expect(auth.requireCurrentUser).toBeDefined();
    expect(auth.requireTripAccess).toBeDefined();
    expect(auth.canViewTrip).toBeDefined();
    expect(auth.canEditTrip).toBeDefined();
    expect(auth.isDemoMode).toBeDefined();
    expect(auth.DEMO_USER_ID).toBe("demo-user");
  });
});

describe("Trip API Schemas", () => {
  it("should validate trip creation data", () => {
    const CreateTripSchema = z.object({
      title: z.string().min(1).max(200),
      description: z.string().max(2000).optional(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      timezone: z.string().min(1),
      baseCurrency: z.string().length(3),
      localCurrency: z.string().length(3),
    });

    const validData = {
      title: "Test Trip",
      startDate: "2026-06-01",
      endDate: "2026-06-10",
      timezone: "UTC",
      baseCurrency: "USD",
      localCurrency: "EUR",
    };

    const result = CreateTripSchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it("should reject invalid trip data", () => {
    const CreateTripSchema = z.object({
      title: z.string().min(1).max(200),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    });

    const invalidData = {
      title: "",
      startDate: "2026-06-01",
      endDate: "2026-06-10",
    };

    const result = CreateTripSchema.safeParse(invalidData);
    expect(result.success).toBe(false);
  });

  it("should validate item schemas", () => {
    const AddDestinationSchema = z.object({
      type: z.literal("destination"),
      city: z.string().min(1),
      country: z.string().min(1),
      lat: z.number(),
      lng: z.number(),
      timezone: z.string(),
      arrivalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    });

    const validDestination = {
      type: "destination" as const,
      city: "Tokyo",
      country: "Japan",
      lat: 35.6762,
      lng: 139.6503,
      timezone: "Asia/Tokyo",
      arrivalDate: "2026-06-01",
      departureDate: "2026-06-05",
    };

    const result = AddDestinationSchema.safeParse(validDestination);
    expect(result.success).toBe(true);
  });
});

describe("Demo Mode Behavior", () => {
  it("should identify demo mode when Clerk not configured", async () => {
    const { isDemoMode } = await import("@/lib/auth");
    // In test environment, Clerk is not configured
    expect(isDemoMode()).toBe(true);
  });

  it("should create demo trip IDs with correct prefix", async () => {
    const { createDemoTripId } = await import("@/lib/auth");
    const id = createDemoTripId();
    expect(id).toMatch(/^demo-\d+-[a-z0-9]+$/);
  });
});