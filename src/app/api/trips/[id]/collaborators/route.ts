import { createId } from "@paralleldrive/cuid2";
import { createHash } from "crypto";
import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isDemoMode, requireTripAccess } from "@/lib/auth";
import { getDb, schema } from "@/lib/db/client";
import { invitations, tripCollaborators, users } from "@/lib/db/schema";

const InviteCollaboratorSchema = z.object({
  email: z.string().email(),
  role: z.enum(["editor", "viewer"]),
});

const UpdateCollaboratorSchema = z.object({
  role: z.enum(["editor", "viewer"]),
});

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function generateInvitationToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const base64url = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
  return `span_invite_${base64url}`;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function errorResponse(message: string, status: number, details?: unknown) {
  return NextResponse.json(
    { error: message, details, timestamp: new Date().toISOString() },
    { status }
  );
}

/**
 * POST /api/trips/[id]/collaborators
 * Invite a collaborator to a trip
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tripId } = await params;
    const body = await request.json();
    const parsed = InviteCollaboratorSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
    }

    if (tripId.startsWith("demo-")) {
      return errorResponse("Demo trips cannot manage collaborators", 400);
    }

    if (isDemoMode()) {
      return errorResponse("Cannot manage collaborators in demo mode", 400);
    }

    // Only owners can manage collaborators
    const { trip, user } = await requireTripAccess(tripId, "owner");

    const db = getDb();
    const { email, role } = parsed.data;
    const normalizedEmail = normalizeEmail(email);

    // Prevent inviting self
    if (normalizedEmail === user.email) {
      return errorResponse("You cannot invite yourself", 400);
    }

    // Check if user already exists in our database
    const invitee = await db.query.users.findFirst({
      where: (u, { eq }) => eq(u.email, normalizedEmail),
    });

    // Check for existing collaborator
    if (invitee) {
      const existingCollab = await db.query.tripCollaborators.findFirst({
        where: (c, { eq, and }) => and(eq(c.tripId, tripId), eq(c.userId, invitee.id)),
      });

      if (existingCollab) {
        return errorResponse("User is already a collaborator on this trip", 409, {
          existingRole: existingCollab.role,
        });
      }
    }

    // Check for existing pending invitation
    const existingInvite = await db.query.invitations.findFirst({
      where: (i, { eq, and }) =>
        and(eq(i.tripId, tripId), eq(i.email, normalizedEmail), eq(i.status, "pending")),
    });

    if (existingInvite) {
      return errorResponse("Invitation already sent to this email", 409, {
        invitationId: existingInvite.id,
        status: existingInvite.status,
      });
    }

    // Check max pending invites per trip
    const pendingCount = await db.query.invitations.findMany({
      where: (i, { eq, and }) => and(eq(i.tripId, tripId), eq(i.status, "pending")),
    });

    const maxInvites = parseInt(process.env["MAX_PENDING_INVITES_PER_TRIP"] || "5");
    if (pendingCount.length >= maxInvites) {
      return errorResponse(`Maximum ${maxInvites} pending invitations per trip`, 400);
    }

    // Create invitation
    const rawToken = generateInvitationToken();
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const result = await db.insert(schema.invitations).values({
      tokenHash,
      tripId,
      email: normalizedEmail,
      role,
      invitedBy: user.id,
      expiresAt,
    }).returning();

    const invitation = result[0];
    if (!invitation) {
      return errorResponse("Failed to create invitation", 500);
    }

    // Log audit event
    await db.insert(schema.auditLogs).values({
      userId: user.id,
      action: "invite_collaborator",
      resourceType: "invitation",
      resourceId: invitation.id,
      metadata: { tripId, email: normalizedEmail, role },
    });

    // TODO: Send invitation email if SMTP configured
    // For now, return the invitation token so it can be shared manually
    return NextResponse.json({
      ...invitation,
      token: rawToken, // Only returned once
      inviteUrl: `${process.env["NEXT_PUBLIC_APP_URL"] || "http://localhost:3000"}/invite/${rawToken}`,
    }, { status: 201 });
  } catch (error) {
    console.error("Failed to invite collaborator:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to invite collaborator", 500);
  }
}

/**
 * GET /api/trips/[id]/collaborators
 * List all collaborators for a trip
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tripId } = await params;

    if (tripId.startsWith("demo-")) {
      return errorResponse("Demo trips do not have collaborators", 400);
    }

    if (isDemoMode()) {
      return errorResponse("Cannot list collaborators in demo mode", 400);
    }

    // Require editor access to view collaborators
    const { trip, user } = await requireTripAccess(tripId, "editor");

    const db = getDb();

    const collaborators = await db.query.tripCollaborators.findMany({
      where: (c, { eq }) => eq(c.tripId, tripId),
      with: {
        user: true,
      },
    });

    // Include pending invitations
    const pendingInvites = await db.query.invitations.findMany({
      where: (i, { eq, and }) => and(eq(i.tripId, tripId), eq(i.status, "pending")),
    });

    return NextResponse.json({
      collaborators: collaborators.map(c => ({
        userId: c.userId,
        role: c.role,
        invitedAt: c.invitedAt,
        acceptedAt: c.acceptedAt,
        user: c.user,
      })),
      pendingInvitations: pendingInvites.map(i => ({
        id: i.id,
        email: i.email,
        role: i.role,
        status: i.status,
        invitedAt: i.invitedAt,
        expiresAt: i.expiresAt,
      })),
    });
  } catch (error) {
    console.error("Failed to list collaborators:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to list collaborators", 500);
  }
}