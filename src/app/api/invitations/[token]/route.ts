import { createHash } from "crypto";
import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { invitations, tripCollaborators, trips, users } from "@/lib/db/schema";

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
 * GET /api/invitations/[token]
 * View invitation details (public - for preview before accepting)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    if (!token.startsWith("span_invite_")) {
      return errorResponse("Invalid invitation", 404);
    }

    const db = getDb();
    const tokenHash = createHash("sha256").update(token).digest("hex");

    const invitation = await db.query.invitations.findFirst({
      where: (i, { eq }) => eq(i.tokenHash, tokenHash),
    });

    if (!invitation) {
      return errorResponse("Invitation not found", 404);
    }

    if (invitation.status !== "pending") {
      return errorResponse("Invitation is no longer valid", 400, { status: invitation.status });
    }

    if (invitation.expiresAt && new Date(invitation.expiresAt) < new Date()) {
      return errorResponse("Invitation has expired", 400, { status: "expired" });
    }

    // Fetch trip and inviter separately
    const [trip, inviter] = await Promise.all([
      db.query.trips.findFirst({
        where: (t, { eq }) => eq(t.id, invitation.tripId),
      }),
      db.query.users.findFirst({
        where: (u, { eq }) => eq(u.id, invitation.invitedBy),
      }),
    ]);

    // Return invitation details (without token hash)
    return NextResponse.json({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      status: invitation.status,
      invitedAt: invitation.invitedAt,
      expiresAt: invitation.expiresAt,
      trip: trip ? {
        id: trip.id,
        title: trip.title,
        startDate: trip.startDate,
        endDate: trip.endDate,
      } : null,
      inviter: inviter ? {
        name: inviter.name,
        email: inviter.email,
      } : null,
    });
  } catch (error) {
    console.error("Failed to get invitation:", error);
    return errorResponse("Invalid invitation", 404);
  }
}

/**
 * POST /api/invitations/[token]/accept
 * Accept an invitation
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    if (!token.startsWith("span_invite_")) {
      return errorResponse("Invalid invitation", 404);
    }

    const db = getDb();
    const tokenHash = createHash("sha256").update(token).digest("hex");

    // Get invitation
    const invitation = await db.query.invitations.findFirst({
      where: (i, { eq }) => eq(i.tokenHash, tokenHash),
    });

    if (!invitation) {
      return errorResponse("Invitation not found", 404);
    }

    if (invitation.status !== "pending") {
      return errorResponse("Invitation is no longer valid", 400, { status: invitation.status });
    }

    if (invitation.expiresAt && new Date(invitation.expiresAt) < new Date()) {
      // Mark as expired
      await db.update(schema.invitations)
        .set({ status: "expired" })
        .where(eq(schema.invitations.id, invitation.id));
      return errorResponse("Invitation has expired", 400, { status: "expired" });
    }

    // Get current user (must be authenticated)
    const { getCurrentUser } = await import("@/lib/auth");
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return errorResponse("You must be signed in to accept an invitation", 401);
    }

    // Verify email matches
    if (currentUser.email !== invitation.email) {
      return errorResponse("This invitation is for a different email address", 403);
    }

    // Check if user is already a collaborator
    const existingCollab = await db.query.tripCollaborators.findFirst({
      where: (c, { eq, and }) =>
        and(eq(c.tripId, invitation.tripId), eq(c.userId, currentUser.id)),
    });

    if (existingCollab) {
      // Mark invitation as accepted anyway
      await db.update(schema.invitations)
        .set({ status: "accepted", acceptedAt: new Date() })
        .where(eq(schema.invitations.id, invitation.id));

      return NextResponse.json({
        message: "Already a collaborator on this trip",
        tripId: invitation.tripId,
      });
    }

    // Add as collaborator
    const [collaborator] = await db.insert(schema.tripCollaborators).values({
      tripId: invitation.tripId,
      userId: currentUser.id,
      role: invitation.role,
      acceptedAt: new Date(),
    }).returning();

    // Mark invitation as accepted
    await db.update(schema.invitations)
      .set({ status: "accepted", acceptedAt: new Date() })
      .where(eq(schema.invitations.id, invitation.id));

    // Log audit event
    await db.insert(schema.auditLogs).values({
      userId: currentUser.id,
      action: "accept_invitation",
      resourceType: "invitation",
      resourceId: invitation.id,
      metadata: { tripId: invitation.tripId, role: invitation.role },
    });

    return NextResponse.json({
      message: "Invitation accepted",
      tripId: invitation.tripId,
      role: invitation.role,
    });
  } catch (error) {
    console.error("Failed to accept invitation:", error);
    return errorResponse("Failed to accept invitation", 500);
  }
}