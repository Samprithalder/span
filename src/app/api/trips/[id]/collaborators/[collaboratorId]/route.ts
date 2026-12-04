import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isDemoMode, requireTripAccess } from "@/lib/auth";
import { getDb, schema } from "@/lib/db/client";
import { invitations, tripCollaborators } from "@/lib/db/schema";

const UpdateCollaboratorSchema = z.object({
  role: z.enum(["editor", "viewer"]),
});

function errorResponse(message: string, status: number, details?: unknown) {
  return NextResponse.json(
    { error: message, details, timestamp: new Date().toISOString() },
    { status }
  );
}

/**
 * PATCH /api/trips/[id]/collaborators/[collaboratorId]
 * Update a collaborator's role
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; collaboratorId: string }> }
) {
  try {
    const { id: tripId, collaboratorId } = await params;
    const body = await request.json();
    const parsed = UpdateCollaboratorSchema.safeParse(body);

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
    const { role } = parsed.data;

    // Find the collaborator
    const collaborator = await db.query.tripCollaborators.findFirst({
      where: (c, { eq, and }) => and(eq(c.tripId, tripId), eq(c.userId, collaboratorId)),
    });

    if (!collaborator) {
      return errorResponse("Collaborator not found", 404);
    }

    // Prevent removing/altering the owner
    if (collaborator.userId === trip.userId) {
      return errorResponse("Cannot modify trip owner", 400);
    }

    // Prevent user from demoting themselves (if they're the owner, they shouldn't be here anyway)
    if (collaborator.userId === user.id) {
      return errorResponse("Cannot modify your own role", 400);
    }

    // Update role
    const [updated] = await db.update(schema.tripCollaborators)
      .set({ role, updatedAt: new Date() })
      .where(and(eq(schema.tripCollaborators.tripId, tripId), eq(schema.tripCollaborators.userId, collaboratorId)))
      .returning();

    // Log audit event
    await db.insert(schema.auditLogs).values({
      userId: user.id,
      action: "update_collaborator_role",
      resourceType: "collaborator",
      resourceId: collaboratorId,
      metadata: { tripId, newRole: role, oldRole: collaborator.role },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to update collaborator:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to update collaborator", 500);
  }
}

/**
 * DELETE /api/trips/[id]/collaborators/[collaboratorId]
 * Remove a collaborator from a trip
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; collaboratorId: string }> }
) {
  try {
    const { id: tripId, collaboratorId } = await params;

    if (tripId.startsWith("demo-")) {
      return errorResponse("Demo trips cannot manage collaborators", 400);
    }

    if (isDemoMode()) {
      return errorResponse("Cannot manage collaborators in demo mode", 400);
    }

    // Only owners can manage collaborators
    const { trip, user } = await requireTripAccess(tripId, "owner");

    const db = getDb();

    // Find the collaborator
    const collaborator = await db.query.tripCollaborators.findFirst({
      where: (c, { eq, and }) => and(eq(c.tripId, tripId), eq(c.userId, collaboratorId)),
    });

    if (!collaborator) {
      return errorResponse("Collaborator not found", 404);
    }

    // Prevent removing the owner
    if (collaborator.userId === trip.userId) {
      return errorResponse("Cannot remove trip owner", 400);
    }

    // Prevent user from removing themselves
    if (collaborator.userId === user.id) {
      return errorResponse("Cannot remove yourself", 400);
    }

    // Remove collaborator
    await db.delete(schema.tripCollaborators)
      .where(and(eq(schema.tripCollaborators.tripId, tripId), eq(schema.tripCollaborators.userId, collaboratorId)));

    // Log audit event
    await db.insert(schema.auditLogs).values({
      userId: user.id,
      action: "remove_collaborator",
      resourceType: "collaborator",
      resourceId: collaboratorId,
      metadata: { tripId, removedRole: collaborator.role },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to remove collaborator:", error);
    if (error instanceof Error) {
      if (error.message.startsWith("UNAUTHORIZED")) return errorResponse(error.message, 401);
      if (error.message.startsWith("FORBIDDEN")) return errorResponse(error.message, 403);
    }
    return errorResponse("Failed to remove collaborator", 500);
  }
}