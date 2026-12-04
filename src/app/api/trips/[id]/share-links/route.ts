import { createId } from "@paralleldrive/cuid2";
import { createHash } from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isDemoMode, requireTripAccess } from "@/lib/auth";
import { getDb, schema } from "@/lib/db/client";
import { shareTokens } from "@/lib/db/schema";

const CreateShareLinkSchema = z.object({
  expiresInDays: z.number().int().min(1).max(365).optional(),
  expiresAt: z.string().datetime().optional(),
});

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function generateShareToken(): string {
  // Generate cryptographically secure token
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const base64url = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
  return `span_share_${base64url}`;
}

function errorResponse(message: string, status: number, details?: unknown) {
  return NextResponse.json(
    { error: message, details, timestamp: new Date().toISOString() },
    { status }
  );
}

/**
 * POST /api/trips/[id]/share-links
 * Create a new share link for a trip
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tripId } = await params;
    const body = await request.json();
    const parsed = CreateShareLinkSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
    }

    if (tripId.startsWith("demo-")) {
      return errorResponse("Demo trips cannot create share links via API", 400);
    }

    if (isDemoMode()) {
      return errorResponse("Cannot create share links in demo mode", 400);
    }

    // Require editor access (editors and owners can create share links)
    const { trip, user } = await requireTripAccess(tripId, "editor");

    const db = getDb();
    const { expiresInDays, expiresAt } = parsed.data;

    // Calculate expiration
    let expiration: Date | null = null;
    if (expiresAt) {
      expiration = new Date(expiresAt);
    } else if (expiresInDays) {
      expiration = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
    } else {
      // Default: 7 days
      expiration = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }

    // Check existing active share links count
    const existingShares = await db.query.shareTokens.findMany({
      where: (st, { eq, and, isNull }) => and(eq(st.tripId, tripId), isNull(st.revokedAt)),
    });

    const maxShares = parseInt(process.env["MAX_ACTIVE_SHARES_PER_TRIP"] || "10");
    if (existingShares.length >= maxShares) {
      return errorResponse(`Maximum ${maxShares} active share links allowed per trip`, 400);
    }

    // Generate token and hash
    const rawToken = generateShareToken();
    const tokenHash = hashToken(rawToken);

    // Create share token
    const shareTokenResult = await db.insert(schema.shareTokens).values({
      tokenHash,
      tripId,
      role: "viewer", // Share links are read-only by default
      expiresAt: expiration,
      createdBy: user.id,
    }).returning();

    const shareToken = shareTokenResult[0];
    if (!shareToken) {
      return errorResponse("Failed to create share link", 500);
    }

    // Log audit event
    await db.insert(schema.auditLogs).values({
      userId: user.id,
      action: "create_share_link",
      resourceType: "share_token",
      resourceId: shareToken.id,
      metadata: { tripId, expiresAt: expiration?.toISOString() },
    });

    // Return the raw token (only time it's exposed)
    return NextResponse.json({
      ...shareToken,
      token: rawToken, // Include raw token in response
    }, { status: 201 });
  } catch (error) {
    console.error("Failed to create share link:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to create share link", 500);
  }
}

/**
 * GET /api/trips/[id]/share-links
 * List all share links for a trip
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tripId } = await params;

    if (tripId.startsWith("demo-")) {
      return errorResponse("Demo trips do not have share links", 400);
    }

    if (isDemoMode()) {
      return errorResponse("Cannot list share links in demo mode", 400);
    }

    // Require editor access
    const { trip, user } = await requireTripAccess(tripId, "editor");

    const db = getDb();

    const shareLinks = await db.query.shareTokens.findMany({
      where: (st, { eq }) => eq(st.tripId, tripId),
      orderBy: (st, { desc }) => desc(st.createdAt),
    });

    // Never expose token hashes in list
    const safeLinks = shareLinks.map(({ tokenHash, createdBy, ...rest }) => ({
      ...rest,
      isRevoked: !!rest.revokedAt,
      isExpired: rest.expiresAt ? new Date(rest.expiresAt) < new Date() : false,
    }));

    return NextResponse.json({ shareLinks: safeLinks });
  } catch (error) {
    console.error("Failed to list share links:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to list share links", 500);
  }
}