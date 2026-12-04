import { and, asc, desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isDemoMode, requireTripAccess } from "@/lib/auth";
import { getDb, schema } from "@/lib/db/client";
import { accommodations, activities, destinations, researchItems, transports } from "@/lib/db/schema";

// Update schemas for each item type
const UpdateDestinationSchema = z.object({
  city: z.string().min(1).optional(),
  country: z.string().min(1).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  timezone: z.string().optional(),
  arrivalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().optional(),
});

const UpdateTransportSchema = z.object({
  type: z.enum(["flight", "train", "bus", "car", "ferry", "transfer"]).optional(),
  from: z.string().min(1).optional(),
  to: z.string().min(1).optional(),
  departure: z.string().datetime().optional(),
  arrival: z.string().datetime().optional(),
  provider: z.string().optional(),
  reference: z.string().optional(),
  flightData: z.any().optional(),
  deepLink: z.string().url().optional(),
  notes: z.string().optional(),
});

const UpdateAccommodationSchema = z.object({
  propertyId: z.string().min(1).optional(),
  propertyName: z.string().min(1).optional(),
  roomId: z.string().min(1).optional(),
  roomName: z.string().min(1).optional(),
  checkIn: z.string().datetime().optional(),
  checkOut: z.string().datetime().optional(),
  address: z.string().min(1).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  totalPriceCents: z.number().int().min(0).optional(),
  currency: z.string().length(3).optional(),
  confirmation: z.string().optional(),
  deepLink: z.string().url().optional(),
  notes: z.string().optional(),
});

const UpdateActivitySchema = z.object({
  day: z.number().int().min(1).optional(),
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  location: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  type: z.enum(["sightseeing", "dining", "experience", "transfer", "free-time", "meeting", "other"]).optional(),
  costCents: z.number().int().min(0).optional(),
  currency: z.string().length(3).optional(),
  bookingRef: z.string().optional(),
  deepLink: z.string().url().optional(),
  researchIds: z.array(z.string()).optional(),
  notes: z.string().optional(),
});

const UpdateResearchSchema = z.object({
  title: z.string().min(1).optional(),
  url: z.string().url().optional(),
  source: z.string().min(1).optional(),
  snippet: z.string().optional(),
  type: z.enum(["article", "guide", "forum", "video", "official", "blog", "review"]).optional(),
  retrievedAt: z.string().datetime().optional(),
  tags: z.array(z.string()).optional(),
  day: z.number().int().min(1).optional(),
  isVerified: z.boolean().optional(),
  confidence: z.number().min(0).max(1).optional(),
  domain: z.string().optional(),
  author: z.string().optional(),
  readingTime: z.number().int().min(0).optional(),
  imageUrl: z.string().url().optional(),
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
 * Determine item type from itemId prefix
 */
function getItemType(itemId: string): string | null {
  if (itemId.startsWith("dest-")) return "destination";
  if (itemId.startsWith("trans-")) return "transport";
  if (itemId.startsWith("acc-")) return "accommodation";
  if (itemId.startsWith("act-")) return "activity";
  if (itemId.startsWith("res-")) return "research";
  // For CUID2 IDs, we need to check the database
  return null;
}

/**
 * PATCH /api/trips/[id]/items/[itemId] - Update an item
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { id: tripId, itemId } = await params;
    const body = await request.json();

    // Demo trips can't be modified in DB
    if (tripId.startsWith("demo-")) {
      return errorResponse("Demo trips cannot be modified via API", 400);
    }

    if (isDemoMode()) {
      return errorResponse("Cannot modify trips in demo mode", 400);
    }

    // Require editor access
    const { trip, user } = await requireTripAccess(tripId, "editor");

    const db = getDb();
    let itemType: string | null = getItemType(itemId);
    let updated: unknown = null;

    // If we can't determine type from ID, check all tables
    if (!itemType) {
      const checks = await Promise.all([
        db.query.destinations.findFirst({ where: (d, { eq }) => eq(d.id, itemId) }),
        db.query.transports.findFirst({ where: (t, { eq }) => eq(t.id, itemId) }),
        db.query.accommodations.findFirst({ where: (a, { eq }) => eq(a.id, itemId) }),
        db.query.activities.findFirst({ where: (a, { eq }) => eq(a.id, itemId) }),
        db.query.researchItems.findFirst({ where: (r, { eq }) => eq(r.id, itemId) }),
      ]);
      const types = ["destination", "transport", "accommodation", "activity", "research"] as const;
      for (let i = 0; i < checks.length; i++) {
        const check = checks[i];
        if (check && check.tripId === tripId) {
          const typeValue = types[i];
          if (typeValue) {
            itemType = typeValue;
            break;
          }
        }
      }
    }

    if (!itemType) {
      return errorResponse("Item not found", 404);
    }

    switch (itemType) {
      case "destination": {
        const parsed = UpdateDestinationSchema.safeParse(body);
        if (!parsed.success) {
          return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
        }
        const data = parsed.data;
        const updateData: Partial<typeof schema.destinations.$inferInsert> = {
          updatedAt: new Date(),
        };
        if (data.city !== undefined) updateData.city = data.city;
        if (data.country !== undefined) updateData.country = data.country;
        if (data.lat !== undefined) updateData.lat = data.lat.toString();
        if (data.lng !== undefined) updateData.lng = data.lng.toString();
        if (data.timezone !== undefined) updateData.timezone = data.timezone;
        if (data.arrivalDate !== undefined) updateData.arrivalDate = data.arrivalDate;
        if (data.departureDate !== undefined) updateData.departureDate = data.departureDate;
        if (data.notes !== undefined) updateData.notes = data.notes;

        const [result] = await db
          .update(schema.destinations)
          .set(updateData)
          .where(and(eq(schema.destinations.id, itemId), eq(schema.destinations.tripId, tripId)))
          .returning();
        if (!result) return errorResponse("Item not found", 404);
        updated = result;
        break;
      }

      case "transport": {
        const parsed = UpdateTransportSchema.safeParse(body);
        if (!parsed.success) {
          return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
        }
        const data = parsed.data;
        const updateData: Partial<typeof schema.transports.$inferInsert> = {
          updatedAt: new Date(),
        };
        if (data.type !== undefined) updateData.type = data.type;
        if (data.from !== undefined) updateData.from = data.from;
        if (data.to !== undefined) updateData.to = data.to;
        if (data.departure !== undefined) updateData.departure = new Date(data.departure);
        if (data.arrival !== undefined) updateData.arrival = new Date(data.arrival);
        if (data.provider !== undefined) updateData.provider = data.provider;
        if (data.reference !== undefined) updateData.reference = data.reference;
        if (data.flightData !== undefined) updateData.flightData = data.flightData;
        if (data.deepLink !== undefined) updateData.deepLink = data.deepLink;
        if (data.notes !== undefined) updateData.notes = data.notes;

        const [result] = await db
          .update(schema.transports)
          .set(updateData)
          .where(and(eq(schema.transports.id, itemId), eq(schema.transports.tripId, tripId)))
          .returning();
        if (!result) return errorResponse("Item not found", 404);
        updated = result;
        break;
      }

      case "accommodation": {
        const parsed = UpdateAccommodationSchema.safeParse(body);
        if (!parsed.success) {
          return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
        }
        const data = parsed.data;
        const updateData: Partial<typeof schema.accommodations.$inferInsert> = {
          updatedAt: new Date(),
        };
        if (data.propertyId !== undefined) updateData.propertyId = data.propertyId;
        if (data.propertyName !== undefined) updateData.propertyName = data.propertyName;
        if (data.roomId !== undefined) updateData.roomId = data.roomId;
        if (data.roomName !== undefined) updateData.roomName = data.roomName;
        if (data.checkIn !== undefined) updateData.checkIn = new Date(data.checkIn);
        if (data.checkOut !== undefined) updateData.checkOut = new Date(data.checkOut);
        if (data.address !== undefined) updateData.address = data.address;
        if (data.lat !== undefined) updateData.lat = data.lat.toString();
        if (data.lng !== undefined) updateData.lng = data.lng.toString();
        if (data.totalPriceCents !== undefined) updateData.totalPriceCents = data.totalPriceCents;
        if (data.currency !== undefined) updateData.currency = data.currency;
        if (data.confirmation !== undefined) updateData.confirmation = data.confirmation;
        if (data.deepLink !== undefined) updateData.deepLink = data.deepLink;
        if (data.notes !== undefined) updateData.notes = data.notes;

        const [result] = await db
          .update(schema.accommodations)
          .set(updateData)
          .where(and(eq(schema.accommodations.id, itemId), eq(schema.accommodations.tripId, tripId)))
          .returning();
        if (!result) return errorResponse("Item not found", 404);
        updated = result;
        break;
      }

      case "activity": {
        const parsed = UpdateActivitySchema.safeParse(body);
        if (!parsed.success) {
          return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
        }
        const data = parsed.data;
        const updateData: Partial<typeof schema.activities.$inferInsert> = {
          updatedAt: new Date(),
        };
        if (data.day !== undefined) updateData.day = data.day;
        if (data.title !== undefined) updateData.title = data.title;
        if (data.description !== undefined) updateData.description = data.description;
        if (data.startTime !== undefined) updateData.startTime = data.startTime;
        if (data.endTime !== undefined) updateData.endTime = data.endTime;
        if (data.location !== undefined) updateData.location = data.location;
        if (data.lat !== undefined) updateData.lat = data.lat.toString();
        if (data.lng !== undefined) updateData.lng = data.lng.toString();
        if (data.type !== undefined) updateData.type = data.type;
        if (data.costCents !== undefined) updateData.costCents = data.costCents;
        if (data.currency !== undefined) updateData.currency = data.currency;
        if (data.bookingRef !== undefined) updateData.bookingRef = data.bookingRef;
        if (data.deepLink !== undefined) updateData.deepLink = data.deepLink;
        if (data.researchIds !== undefined) updateData.researchIds = data.researchIds;
        if (data.notes !== undefined) updateData.notes = data.notes;

        const [result] = await db
          .update(schema.activities)
          .set(updateData)
          .where(and(eq(schema.activities.id, itemId), eq(schema.activities.tripId, tripId)))
          .returning();
        if (!result) return errorResponse("Item not found", 404);
        updated = result;
        break;
      }

      case "research": {
        const parsed = UpdateResearchSchema.safeParse(body);
        if (!parsed.success) {
          return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
        }
        const data = parsed.data;
        const updateData: Partial<typeof schema.researchItems.$inferInsert> = {
          updatedAt: new Date(),
        };
        if (data.title !== undefined) updateData.title = data.title;
        if (data.url !== undefined) updateData.url = data.url;
        if (data.source !== undefined) updateData.source = data.source;
        if (data.snippet !== undefined) updateData.snippet = data.snippet;
        if (data.type !== undefined) updateData.type = data.type;
        if (data.retrievedAt !== undefined) updateData.retrievedAt = new Date(data.retrievedAt);
        if (data.tags !== undefined) updateData.tags = data.tags;
        if (data.day !== undefined) updateData.day = data.day;
        if (data.isVerified !== undefined) updateData.isVerified = data.isVerified;
        if (data.confidence !== undefined) updateData.confidence = data.confidence.toString();
        if (data.domain !== undefined) updateData.domain = data.domain;
        if (data.author !== undefined) updateData.author = data.author;
        if (data.readingTime !== undefined) updateData.readingTime = data.readingTime;
        if (data.imageUrl !== undefined) updateData.imageUrl = data.imageUrl;

        const [result] = await db
          .update(schema.researchItems)
          .set(updateData)
          .where(and(eq(schema.researchItems.id, itemId), eq(schema.researchItems.tripId, tripId)))
          .returning();
        if (!result) return errorResponse("Item not found", 404);
        updated = result;
        break;
      }
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to update trip item:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to update trip item", 500);
  }
}

/**
 * DELETE /api/trips/[id]/items/[itemId] - Delete an item
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { id: tripId, itemId } = await params;

    // Demo trips can't be modified in DB
    if (tripId.startsWith("demo-")) {
      return errorResponse("Demo trips cannot be modified via API", 400);
    }

    if (isDemoMode()) {
      return errorResponse("Cannot modify trips in demo mode", 400);
    }

    // Require editor access
    const { trip, user } = await requireTripAccess(tripId, "editor");

    const db = getDb();
    let itemType: string | null = getItemType(itemId);
    let deleted = false;

    // If we can't determine type from ID, check all tables
    if (!itemType) {
      const checks = await Promise.all([
        db.query.destinations.findFirst({ where: (d, { eq }) => eq(d.id, itemId) }),
        db.query.transports.findFirst({ where: (t, { eq }) => eq(t.id, itemId) }),
        db.query.accommodations.findFirst({ where: (a, { eq }) => eq(a.id, itemId) }),
        db.query.activities.findFirst({ where: (a, { eq }) => eq(a.id, itemId) }),
        db.query.researchItems.findFirst({ where: (r, { eq }) => eq(r.id, itemId) }),
      ]);
      const types = ["destination", "transport", "accommodation", "activity", "research"] as const;
      for (let i = 0; i < checks.length; i++) {
        const check = checks[i];
        if (check && check.tripId === tripId) {
          const typeValue = types[i];
          if (typeValue) {
            itemType = typeValue;
            break;
          }
        }
      }
    }

    if (!itemType) {
      return errorResponse("Item not found", 404);
    }

    switch (itemType) {
      case "destination": {
        const dest = await db.query.destinations.findFirst({
          where: (d, { eq }) => eq(d.id, itemId),
        });
        if (!dest || dest.tripId !== tripId) return errorResponse("Item not found", 404);

        await db.delete(schema.destinations).where(eq(schema.destinations.id, itemId));

        // Reorder positions
        const remaining = await db.query.destinations.findMany({
          where: (d, { eq }) => eq(d.tripId, tripId),
          orderBy: (d, { asc }) => asc(d.position),
        });
        for (let i = 0; i < remaining.length; i++) {
          const item = remaining[i];
          if (item) {
            await db
              .update(schema.destinations)
              .set({ position: i })
              .where(eq(schema.destinations.id, item.id));
          }
        }
        deleted = true;
        break;
      }

      case "transport": {
        const transport = await db.query.transports.findFirst({
          where: (t, { eq }) => eq(t.id, itemId),
        });
        if (!transport || transport.tripId !== tripId) return errorResponse("Item not found", 404);
        await db.delete(schema.transports).where(eq(schema.transports.id, itemId));
        deleted = true;
        break;
      }

      case "accommodation": {
        const acc = await db.query.accommodations.findFirst({
          where: (a, { eq }) => eq(a.id, itemId),
        });
        if (!acc || acc.tripId !== tripId) return errorResponse("Item not found", 404);
        await db.delete(schema.accommodations).where(eq(schema.accommodations.id, itemId));
        deleted = true;
        break;
      }

      case "activity": {
        const activity = await db.query.activities.findFirst({
          where: (a, { eq }) => eq(a.id, itemId),
        });
        if (!activity || activity.tripId !== tripId) return errorResponse("Item not found", 404);

        await db.delete(schema.activities).where(eq(schema.activities.id, itemId));

        // Reorder positions
        const remaining = await db.query.activities.findMany({
          where: (a, { eq, and }) => and(eq(a.tripId, tripId), eq(a.day, activity.day)),
          orderBy: (a, { asc }) => asc(a.dayPosition),
        });
        for (let i = 0; i < remaining.length; i++) {
          const item = remaining[i];
          if (item) {
            await db
              .update(schema.activities)
              .set({ dayPosition: i })
              .where(eq(schema.activities.id, item.id));
          }
        }
        deleted = true;
        break;
      }

      case "research": {
        const research = await db.query.researchItems.findFirst({
          where: (r, { eq }) => eq(r.id, itemId),
        });
        if (!research || research.tripId !== tripId) return errorResponse("Item not found", 404);
        await db.delete(schema.researchItems).where(eq(schema.researchItems.id, itemId));
        deleted = true;
        break;
      }
    }

    if (!deleted) {
      return errorResponse("Item not found", 404);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete trip item:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to delete trip item", 500);
  }
}