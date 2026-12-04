import { createId } from "@paralleldrive/cuid2";
import { asc, desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isDemoMode, requireTripAccess } from "@/lib/auth";
import { getDb, schema } from "@/lib/db/client";
import { accommodations, activities, destinations, researchItems, transports } from "@/lib/db/schema";

// Request validation schemas
const AddDestinationSchema = z.object({
  type: z.literal("destination"),
  city: z.string().min(1),
  country: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
  timezone: z.string(),
  arrivalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().optional(),
});

const AddTransportSchema = z.object({
  type: z.literal("transport"),
  transportType: z.enum(["flight", "train", "bus", "car", "ferry", "transfer"]),
  from: z.string().min(1),
  to: z.string().min(1),
  departure: z.string().datetime(),
  arrival: z.string().datetime(),
  provider: z.string().optional(),
  reference: z.string().optional(),
  flightData: z.any().optional(),
  deepLink: z.string().url().optional(),
  notes: z.string().optional(),
});

const AddAccommodationSchema = z.object({
  type: z.literal("accommodation"),
  propertyId: z.string().min(1),
  propertyName: z.string().min(1),
  roomId: z.string().min(1),
  roomName: z.string().min(1),
  checkIn: z.string().datetime(),
  checkOut: z.string().datetime(),
  address: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
  totalPriceCents: z.number().int().min(0),
  currency: z.string().length(3),
  confirmation: z.string().optional(),
  deepLink: z.string().url().optional(),
  notes: z.string().optional(),
});

const AddActivitySchema = z.object({
  type: z.literal("activity"),
  day: z.number().int().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  location: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  activityType: z.enum(["sightseeing", "dining", "experience", "transfer", "free-time", "meeting", "other"]),
  costCents: z.number().int().min(0).optional(),
  currency: z.string().length(3).optional(),
  bookingRef: z.string().optional(),
  deepLink: z.string().url().optional(),
  researchIds: z.array(z.string()).default([]),
  notes: z.string().optional(),
});

const AddResearchSchema = z.object({
  type: z.literal("research"),
  title: z.string().min(1),
  url: z.string().url(),
  source: z.string().min(1),
  snippet: z.string().optional(),
  researchType: z.enum(["article", "guide", "forum", "video", "official", "blog", "review"]),
  retrievedAt: z.string().datetime(),
  tags: z.array(z.string()).default([]),
  day: z.number().int().min(1).optional(),
  isVerified: z.boolean().default(false),
  confidence: z.number().min(0).max(1).default(0.5),
  domain: z.string().optional(),
  author: z.string().optional(),
  readingTime: z.number().int().min(0).optional(),
  imageUrl: z.string().url().optional(),
});

const AddItemSchema = z.discriminatedUnion("type", [
  AddDestinationSchema,
  AddTransportSchema,
  AddAccommodationSchema,
  AddActivitySchema,
  AddResearchSchema,
]);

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
 * POST /api/trips/[id]/items - Add an item to a trip
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tripId } = await params;
    const body = await request.json();
    const parsed = AddItemSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
    }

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
    const item = parsed.data;
    let result;

    switch (item.type) {
      case "destination": {
        // Get max position
        const maxPos = await db.query.destinations.findFirst({
          where: (d, { eq }) => eq(d.tripId, tripId),
          orderBy: (d, { desc }) => desc(d.position),
        });
        const position = (maxPos?.position ?? -1) + 1;

        [result] = await db.insert(schema.destinations).values({
          tripId,
          position,
          city: item.city,
          country: item.country,
          lat: item.lat.toString(),
          lng: item.lng.toString(),
          timezone: item.timezone,
          arrivalDate: item.arrivalDate,
          departureDate: item.departureDate,
          notes: item.notes,
          id: createId(),
        }).returning();
        break;
      }

      case "transport": {
        [result] = await db.insert(schema.transports).values({
          tripId,
          type: item.transportType,
          from: item.from,
          to: item.to,
          departure: new Date(item.departure),
          arrival: new Date(item.arrival),
          provider: item.provider,
          reference: item.reference,
          flightData: item.flightData,
          deepLink: item.deepLink,
          notes: item.notes,
          id: createId(),
        }).returning();
        break;
      }

      case "accommodation": {
        [result] = await db.insert(schema.accommodations).values({
          tripId,
          propertyId: item.propertyId,
          propertyName: item.propertyName,
          roomId: item.roomId,
          roomName: item.roomName,
          checkIn: new Date(item.checkIn),
          checkOut: new Date(item.checkOut),
          address: item.address,
          lat: item.lat.toString(),
          lng: item.lng.toString(),
          totalPriceCents: item.totalPriceCents,
          currency: item.currency,
          confirmation: item.confirmation,
          deepLink: item.deepLink,
          notes: item.notes,
          id: createId(),
        }).returning();
        break;
      }

      case "activity": {
        // Get max dayPosition for this day
        const maxPos = await db.query.activities.findFirst({
          where: (a, { eq, and }) => and(eq(a.tripId, tripId), eq(a.day, item.day)),
          orderBy: (a, { desc }) => desc(a.dayPosition),
        });
        const dayPosition = (maxPos?.dayPosition ?? -1) + 1;

        [result] = await db.insert(schema.activities).values({
          tripId,
          day: item.day,
          dayPosition,
          title: item.title,
          description: item.description,
          startTime: item.startTime,
          endTime: item.endTime,
          location: item.location,
          lat: item.lat?.toString(),
          lng: item.lng?.toString(),
          type: item.activityType,
          costCents: item.costCents,
          currency: item.currency,
          bookingRef: item.bookingRef,
          deepLink: item.deepLink,
          researchIds: item.researchIds,
          notes: item.notes,
          id: createId(),
        }).returning();
        break;
      }

      case "research": {
        [result] = await db.insert(schema.researchItems).values({
          tripId,
          title: item.title,
          url: item.url,
          source: item.source,
          snippet: item.snippet,
          type: item.researchType,
          retrievedAt: new Date(item.retrievedAt),
          tags: item.tags,
          day: item.day,
          isVerified: item.isVerified,
          confidence: item.confidence.toString(),
          domain: item.domain,
          author: item.author,
          readingTime: item.readingTime,
          imageUrl: item.imageUrl,
          id: createId(),
        }).returning();
        break;
      }
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Failed to add trip item:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to add trip item", 500);
  }
}