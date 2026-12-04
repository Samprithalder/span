import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";

const ConfirmMigrationSchema = z.object({
  migratedIds: z.array(z.string()).min(1),
});

function errorResponse(message: string, status: number, details?: unknown) {
  return NextResponse.json(
    { error: message, details, timestamp: new Date().toISOString() },
    { status }
  );
}

/**
 * POST /api/migration/confirm
 * Confirm migration and clear localStorage drafts
 * 
 * This is called from client-side after successful import
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return errorResponse("UNAUTHORIZED: You must be signed in", 401);
    }

    const body = await request.json();
    const parsed = ConfirmMigrationSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
    }

    const { migratedIds } = parsed.data;

    // This endpoint is just a confirmation - actual localStorage clearing
    // happens on the client side since localStorage is client-only
    
    return NextResponse.json({
      success: true,
      message: `Confirmed ${migratedIds.length} migrations. Clear local drafts on client.`,
      migratedIds,
    });
  } catch (error) {
    console.error("Failed to confirm migration:", error);
    return errorResponse("Failed to confirm migration", 500);
  }
}