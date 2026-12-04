import { desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createDemoTripId, DEMO_USER_ID, getCurrentUser, isDemoMode } from "@/lib/auth";
import { getDb, schema } from "@/lib/db/client";
import { trips } from "@/lib/db/schema";

// Request validation schemas
const CreateTripSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  coverImage: z.string().url().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timezone: z.string().min(1),
  status: z.enum(["draft", "planning", "confirmed", "in-progress", "completed", "cancelled"]).default("planning"),
  baseCurrency: z.string().length(3),
  localCurrency: z.string().length(3),
});

const TripListQuerySchema = z.object({
  status: z.enum(["draft", "planning", "confirmed", "in-progress", "completed", "cancelled"]).optional(),
  limit: z.coerce.number().min(1).max(100).default(20),
  offset: z.coerce.number().min(0).default(0),
});

/**
 * Error response helper
 */
function errorResponse(message: string, status: number, details?: unknown) {
  return NextResponse.json(
    { error: message, details, timestamp: new Date().toISOString() },
    { status }
  );
}

/**
 * POST /api/trips - Create a new trip
 * Authenticated users: persists to database
 * Demo mode: persists to localStorage (handled client-side)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = CreateTripSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
    }

    const data = parsed.data;

    // Validate dates
    if (new Date(data.startDate) >= new Date(data.endDate)) {
      return errorResponse("End date must be after start date", 400);
    }

    // In demo mode without auth, return a demo trip ID for client-side localStorage
    if (isDemoMode()) {
      const demoTripId = createDemoTripId();
      return NextResponse.json(
        {
          id: demoTripId,
          ...data,
          destinations: [],
          transport: [],
          accommodations: [],
          activities: [],
          research: [],
          collaborators: [],
          currency: { baseCurrency: data.baseCurrency, localCurrency: data.localCurrency },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        { status: 201 }
      );
    }

    // Authenticated flow
    const user = await getCurrentUser();
    if (!user) {
      return errorResponse("UNAUTHORIZED: You must be signed in to create trips", 401);
    }

    const db = getDb();

    const [trip] = await db
      .insert(schema.trips)
      .values({
        userId: user.id,
        title: data.title,
        description: data.description,
        coverImage: data.coverImage,
        startDate: data.startDate,
        endDate: data.endDate,
        timezone: data.timezone,
        status: data.status,
        baseCurrency: data.baseCurrency,
        localCurrency: data.localCurrency,
      })
      .returning();

    // Create default currency preference for user if not exists
    await db
      .insert(schema.currencyPreferences)
      .values({
        userId: user.id,
        baseCurrency: data.baseCurrency,
        localCurrency: data.localCurrency,
      })
      .onConflictDoUpdate({
        target: schema.currencyPreferences.userId,
        set: {
          baseCurrency: data.baseCurrency,
          localCurrency: data.localCurrency,
          updatedAt: new Date(),
        },
      });

    return NextResponse.json(trip, { status: 201 });
  } catch (error) {
    console.error("Failed to create trip:", error);
    if (error instanceof Error && error.message.startsWith("UNAUTHORIZED")) {
      return errorResponse(error.message, 401);
    }
    return errorResponse("Failed to create trip", 500);
  }
}

/**
 * GET /api/trips - List user's trips
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = TripListQuerySchema.safeParse(Object.fromEntries(searchParams));

    if (!parsed.success) {
      return errorResponse("Invalid query parameters", 400, parsed.error.flatten().fieldErrors);
    }

    const { status, limit, offset } = parsed.data;

    // Demo mode: return empty array (client uses localStorage)
    if (isDemoMode()) {
      return NextResponse.json({ trips: [], total: 0 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return errorResponse("UNAUTHORIZED: You must be signed in to view trips", 401);
    }

    const db = getDb();
    const conditions = [eq(schema.trips.userId, user.id)];
    if (status) {
      conditions.push(eq(schema.trips.status, status));
    }

    const userTrips = await db.query.trips.findMany({
      where: (t, { eq, and }) => and(...conditions),
      orderBy: (t, { desc }) => desc(t.updatedAt),
      limit,
      offset,
      with: {
        destinations: {
          orderBy: (d: typeof schema.destinations.$inferSelect, ops: { asc: (col: typeof schema.destinations.$inferSelect["position"]) => any }) => ops.asc(d.position),
        },
      },
    });

    return NextResponse.json({ trips: userTrips });
  } catch (error) {
    console.error("Failed to list trips:", error);
    if (error instanceof Error && error.message.startsWith("UNAUTHORIZED")) {
      return errorResponse(error.message, 401);
    }
    return errorResponse("Failed to list trips", 500);
  }
}