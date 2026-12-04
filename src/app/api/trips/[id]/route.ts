import { asc, desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { canViewTrip, isDemoMode, requireTripAccess } from "@/lib/auth";
import { getDb, schema } from "@/lib/db/client";
import { trips } from "@/lib/db/schema";

// Request validation schemas
const UpdateTripSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  coverImage: z.string().url().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  timezone: z.string().optional(),
  status: z.enum(["draft", "planning", "confirmed", "in-progress", "completed", "cancelled"]).optional(),
  baseCurrency: z.string().length(3).optional(),
  localCurrency: z.string().length(3).optional(),
  shareToken: z.string().optional(),
  shareExpiresAt: z.string().datetime().optional().nullable(),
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
 * GET /api/trips/[id] - Get a single trip with all relations
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();

    // Check if it's a demo trip ID
    if (id.startsWith("demo-")) {
      return errorResponse("Demo trips are not persisted. Use localStorage.", 404);
    }

    // In demo mode without auth, return 404 for DB trips
    if (isDemoMode()) {
      return errorResponse("Trip not found in demo mode", 404);
    }

    // Try to get current user (may be null in demo mode)
    const { getCurrentUser } = await import("@/lib/auth");
    const user = await getCurrentUser();

    // Check access - viewer role minimum
    let hasAccess = false;
    let trip: typeof schema.trips.$inferSelect | null = null;

    if (user) {
      const access = await canViewTrip(id, user.id);
      hasAccess = access.hasAccess;
      if (access.trip) {
        // Fetch full trip object for response
        const fullTrip = await db.query.trips.findFirst({
          where: (t, { eq }) => eq(t.id, id),
        });
        trip = fullTrip ?? null;
      }
    }

    if (!hasAccess || !trip) {
      // Check if trip exists at all (for 404 vs 403)
      const tripExists = await db.query.trips.findFirst({
        where: (t, { eq }) => eq(t.id, id),
      });

      if (!tripExists) {
        return errorResponse("Trip not found", 404);
      }
      return errorResponse("FORBIDDEN: You don't have access to this trip", 403);
    }

    // Fetch all relations
    const [destinations, transports, accommodations, activities, researchItems, collaborators] = await Promise.all([
      db.query.destinations.findMany({
        where: (d, { eq }) => eq(d.tripId, id),
        orderBy: (d, { asc }) => asc(d.position),
      }),
      db.query.transports.findMany({
        where: (t, { eq }) => eq(t.tripId, id),
        orderBy: (t, { asc }) => asc(t.departure),
      }),
      db.query.accommodations.findMany({
        where: (a, { eq }) => eq(a.tripId, id),
      }),
      db.query.activities.findMany({
        where: (a, { eq }) => eq(a.tripId, id),
        orderBy: (a, { asc }) => [asc(a.day), asc(a.dayPosition)],
      }),
      db.query.researchItems.findMany({
        where: (r, { eq }) => eq(r.tripId, id),
        orderBy: (r, { desc }) => desc(r.savedAt),
      }),
      db.query.tripCollaborators.findMany({
        where: (c, { eq }) => eq(c.tripId, id),
      }),
    ]);

    return NextResponse.json({
      ...trip,
      destinations,
      transports,
      accommodations,
      activities,
      research: researchItems,
      collaborators,
    });
  } catch (error) {
    console.error("Failed to get trip:", error);
    if (error instanceof Error && error.message.startsWith("UNAUTHORIZED")) {
      return errorResponse(error.message, 401);
    }
    return errorResponse("Failed to get trip", 500);
  }
}

/**
 * PATCH /api/trips/[id] - Update a trip
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = UpdateTripSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
    }

    // Demo trips can't be updated in DB
    if (id.startsWith("demo-")) {
      return errorResponse("Demo trips cannot be updated via API", 400);
    }

    if (isDemoMode()) {
      return errorResponse("Cannot update trips in demo mode", 400);
    }

    // Require editor access
    const { trip, user } = await requireTripAccess(id, "editor");

    // Define explicit type for parsed data to avoid index signature issues
    type TripUpdateData = {
      title?: string;
      description?: string;
      coverImage?: string;
      startDate?: string;
      endDate?: string;
      timezone?: string;
      status?: "draft" | "planning" | "confirmed" | "in-progress" | "completed" | "cancelled";
      baseCurrency?: string;
      localCurrency?: string;
      shareToken?: string;
      shareExpiresAt?: string | null;
    };

    // Validate dates if both provided
    // Use unknown to avoid index signature from Zod inference
    const dataUnknown = parsed.data as unknown;
    const data = dataUnknown as TripUpdateData;
    if (data.startDate && data.endDate) {
      if (new Date(data.startDate) >= new Date(data.endDate)) {
        return errorResponse("End date must be after start date", 400);
      }
    } else if (data.startDate && trip.endDate) {
      if (new Date(data.startDate) >= new Date(trip.endDate)) {
        return errorResponse("End date must be after start date", 400);
      }
    } else if (data.endDate && trip.startDate) {
      if (new Date(trip.startDate) >= new Date(data.endDate)) {
        return errorResponse("End date must be after start date", 400);
      }
    }

    const db = getDb();
    const updateData: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    // Use Object.keys to iterate over parsed data without triggering index signature
    const allowedKeys = [
      "title",
      "description",
      "coverImage",
      "startDate",
      "endDate",
      "timezone",
      "status",
      "baseCurrency",
      "localCurrency",
      "shareToken",
      "shareExpiresAt",
    ] as const;

    for (const key of allowedKeys) {
      const value = (parsed.data as Record<string, unknown>)[key];
      if (value !== undefined) {
        if (key === "shareExpiresAt") {
          updateData[key] = value ? new Date(value as string) : null;
        } else {
          updateData[key] = value;
        }
      }
    }

    const [updated] = await db
      .update(schema.trips)
      .set(updateData)
      .where(eq(schema.trips.id, id))
      .returning();

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to update trip:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to update trip", 500);
  }
}

/**
 * DELETE /api/trips/[id] - Delete a trip
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Demo trips can't be deleted via API
    if (id.startsWith("demo-")) {
      return errorResponse("Demo trips cannot be deleted via API", 400);
    }

    if (isDemoMode()) {
      return errorResponse("Cannot delete trips in demo mode", 400);
    }

    // Require owner access
    const { trip, user } = await requireTripAccess(id, "owner");

    const db = getDb();
    await db.delete(schema.trips).where(eq(schema.trips.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete trip:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to delete trip", 500);
  }
}