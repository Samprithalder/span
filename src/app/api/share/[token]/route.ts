import { createHash } from "crypto";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { accommodations, activities, destinations, researchItems, shareTokens, transports, tripCollaborators, trips } from "@/lib/db/schema";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function errorResponse(message: string, status: number, details?: unknown) {
  return NextResponse.json(
    { error: message, details, timestamp: new Date().toISOString() },
    { status }
  );
}

/**
 * GET /api/share/[token]
 * Public endpoint to access a shared trip (read-only)
 * 
 * Security:
 * - Always returns 404 for invalid/unknown/revoked/expired tokens (no enumeration)
 * - Only returns trip data with viewer permissions
 * - No authentication required
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    // Validate token format
    if (!token.startsWith("span_share_")) {
      return errorResponse("Not found", 404);
    }

    const db = getDb();
    const tokenHash = createHash("sha256").update(token).digest("hex");

    // Find share token by hash
    const shareToken = await db.query.shareTokens.findFirst({
      where: (st, { eq }) => eq(st.tokenHash, tokenHash),
    });

    // Always return 404 for security (no token enumeration)
    if (!shareToken) {
      return errorResponse("Not found", 404);
    }

    // Check if revoked
    if (shareToken.revokedAt) {
      return errorResponse("Not found", 404);
    }

    // Check if expired
    if (shareToken.expiresAt && new Date(shareToken.expiresAt) < new Date()) {
      return errorResponse("Not found", 404);
    }

    // Fetch trip separately
    const trip = await db.query.trips.findFirst({
      where: (t, { eq }) => eq(t.id, shareToken.tripId),
    });

    if (!trip) {
      return errorResponse("Not found", 404);
    }

    // Fetch trip relations (read-only access)
    const [destinations, transports, accommodations, activities, researchItems, collaborators] = await Promise.all([
      db.query.destinations.findMany({
        where: (d, { eq }) => eq(d.tripId, trip.id),
        orderBy: (d, { asc }) => asc(d.position),
      }),
      db.query.transports.findMany({
        where: (t, { eq }) => eq(t.tripId, trip.id),
        orderBy: (t, { asc }) => asc(t.departure),
      }),
      db.query.accommodations.findMany({
        where: (a, { eq }) => eq(a.tripId, trip.id),
      }),
      db.query.activities.findMany({
        where: (a, { eq }) => eq(a.tripId, trip.id),
        orderBy: (a, { asc }) => [asc(a.day), asc(a.dayPosition)],
      }),
      db.query.researchItems.findMany({
        where: (r, { eq }) => eq(r.tripId, trip.id),
        orderBy: (r, { desc }) => desc(r.savedAt),
      }),
      db.query.tripCollaborators.findMany({
        where: (c, { eq }) => eq(c.tripId, trip.id),
      }),
    ]);

    // Return trip data with share metadata
    return NextResponse.json({
      ...trip,
      destinations,
      transports,
      accommodations,
      activities,
      research: researchItems,
      collaborators,
      // Share metadata
      shareInfo: {
        isShared: true,
        shareRole: shareToken.role,
        shareExpiresAt: shareToken.expiresAt,
        shareCreatedAt: shareToken.createdAt,
      },
      // Indicate this is a shared (read-only) view
      isSharedView: true,
    });
  } catch (error) {
    console.error("Failed to access shared trip:", error);
    return errorResponse("Not found", 404);
  }
}