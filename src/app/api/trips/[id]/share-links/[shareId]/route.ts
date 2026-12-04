import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { isDemoMode, requireTripAccess } from "@/lib/auth";
import { getDb, schema } from "@/lib/db/client";
import { shareTokens } from "@/lib/db/schema";

function errorResponse(message: string, status: number, details?: unknown) {
  return NextResponse.json(
    { error: message, details, timestamp: new Date().toISOString() },
    { status }
  );
}

/**
 * DELETE /api/trips/[id]/share-links/[shareId]
 * Revoke a share link
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; shareId: string }> }
) {
  try {
    const { id: tripId, shareId } = await params;

    if (tripId.startsWith("demo-")) {
      return errorResponse("Demo trips do not have share links", 400);
    }

    if (isDemoMode()) {
      return errorResponse("Cannot revoke share links in demo mode", 400);
    }

    // Require editor access (editors and owners can revoke share links)
    const { trip, user } = await requireTripAccess(tripId, "editor");

    const db = getDb();

    // Find the share token
    const shareToken = await db.query.shareTokens.findFirst({
      where: (st, { eq, and }) => and(eq(st.id, shareId), eq(st.tripId, tripId)),
    });

    if (!shareToken) {
      return errorResponse("Share link not found", 404);
    }

    if (shareToken.revokedAt) {
      return errorResponse("Share link already revoked", 400);
    }

    // Revoke the share link
    await db.update(schema.shareTokens)
      .set({ revokedAt: new Date() })
      .where(eq(schema.shareTokens.id, shareId));

    // Log audit event
    await db.insert(schema.auditLogs).values({
      userId: user.id,
      action: "revoke_share_link",
      resourceType: "share_token",
      resourceId: shareId,
      metadata: { tripId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to revoke share link:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to revoke share link", 500);
  }
}