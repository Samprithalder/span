import { createId } from "@paralleldrive/cuid2";
import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isDemoMode, requireTripAccess } from "@/lib/auth";
import { getDb, schema } from "@/lib/db/client";
import { accommodations, researchItems, transports } from "@/lib/db/schema";

// Request validation schemas
const SaveFlightSchema = z.object({
  type: z.literal("flight"),
  flightId: z.string(),
  flightData: z.any(), // Full flight offer object
  from: z.string(),
  to: z.string(),
  departure: z.string().datetime(),
  arrival: z.string().datetime(),
  provider: z.string().optional(),
  reference: z.string().optional(),
  deepLink: z.string().url().optional(),
  notes: z.string().optional(),
});

const SaveStaySchema = z.object({
  type: z.literal("stay"),
  propertyId: z.string(),
  propertyName: z.string(),
  roomId: z.string(),
  roomName: z.string(),
  checkIn: z.string().datetime(),
  checkOut: z.string().datetime(),
  address: z.string(),
  lat: z.number(),
  lng: z.number(),
  totalPriceCents: z.number().int().min(0),
  currency: z.string().length(3),
  confirmation: z.string().optional(),
  deepLink: z.string().url().optional(),
  notes: z.string().optional(),
});

const SaveResearchSchema = z.object({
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

const SaveItemSchema = z.discriminatedUnion("type", [
  SaveFlightSchema,
  SaveStaySchema,
  SaveResearchSchema,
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
 * POST /api/trips/[id]/saved-items - Save a flight, stay, or research item to a trip
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tripId } = await params;
    const body = await request.json();
    const parsed = SaveItemSchema.safeParse(body);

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
      case "flight": {
        // Check for duplicate (same flight reference)
        if (item.reference) {
          const existing = await db.query.transports.findFirst({
            where: (t, { eq, and }) =>
              and(eq(t.tripId, tripId), eq(t.reference, item.reference!)),
          });
          if (existing) {
            return errorResponse("This flight is already saved to this trip", 409, { existingId: existing.id });
          }
        }

        [result] = await db.insert(schema.transports).values({
          tripId,
          type: "flight",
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

      case "stay": {
        // Check for duplicate (same property + room + dates)
        const existing = await db.query.accommodations.findFirst({
          where: (a, { eq, and }) =>
            and(
              eq(a.tripId, tripId),
              eq(a.propertyId, item.propertyId),
              eq(a.roomId, item.roomId),
              eq(a.checkIn, new Date(item.checkIn)),
              eq(a.checkOut, new Date(item.checkOut))
            ),
        });
        if (existing) {
          return errorResponse("This stay is already saved to this trip", 409, { existingId: existing.id });
        }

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

      case "research": {
        // Check for duplicate (same URL)
        const existing = await db.query.researchItems.findFirst({
          where: (r, { eq, and }) => and(eq(r.tripId, tripId), eq(r.url, item.url)),
        });
        if (existing) {
          return errorResponse("This research item is already saved to this trip", 409, { existingId: existing.id });
        }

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
    console.error("Failed to save item to trip:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to save item to trip", 500);
  }
}