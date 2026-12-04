import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getLocalStorageDrafts } from "@/lib/migration/m1-to-m2";
import { M1TripSchema } from "@/lib/migration/m1-to-m2";

function errorResponse(message: string, status: number, details?: unknown) {
  return NextResponse.json(
    { error: message, details, timestamp: new Date().toISOString() },
    { status }
  );
}

/**
 * GET /api/migration/drafts
 * List localStorage drafts available for migration
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return errorResponse("UNAUTHORIZED: You must be signed in to migrate drafts", 401);
    }

    // Get drafts from localStorage (client-side only, but we'll simulate)
    // In reality, this would be called from client-side
    // For API, we return the structure expected by client
    
    return NextResponse.json({
      message: "Call this from client-side to access localStorage",
      endpoint: "Use client-side migration utility",
    });
  } catch (error) {
    console.error("Failed to get drafts:", error);
    return errorResponse("Failed to get drafts", 500);
  }
}