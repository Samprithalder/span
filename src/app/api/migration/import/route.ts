import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db/client";
import { eq, and } from "drizzle-orm";
import { trips } from "@/lib/db/schema";
import { createTripFromM1 } from "@/lib/migration/m1-to-m2";
import { M1TripSchema } from "@/lib/migration/m1-to-m2";

const ImportDraftsSchema = z.object({
  draftIds: z.array(z.string()).min(1),
});

function errorResponse(message: string, status: number, details?: unknown) {
  return NextResponse.json(
    { error: message, details, timestamp: new Date().toISOString() },
    { status }
  );
}

/**
 * POST /api/migration/import
 * Import selected localStorage drafts to database
 * 
 * Note: This expects the draft data to be sent from client
 * since localStorage is client-side only
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return errorResponse("UNAUTHORIZED: You must be signed in to import drafts", 401);
    }

    const body = await request.json();
    const parsed = ImportDraftsSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse("Invalid request body", 400, parsed.error.flatten().fieldErrors);
    }

    const { draftIds } = parsed.data;
    const { drafts: allDrafts } = body as { drafts: unknown[] };

    // Filter and validate selected drafts
    const selectedDrafts = allDrafts
      .filter((d: unknown): d is Record<string, unknown> => typeof d === "object" && d !== null && "id" in d)
      .filter((d: Record<string, unknown>) => draftIds.includes(d["id"] as string))
      .map((d: Record<string, unknown>) => {
        const result = M1TripSchema.safeParse(d);
        return { draftId: d["id"] as string, valid: result.success, data: result.data, errors: result.error?.issues };
      });

    const invalidDrafts = selectedDrafts.filter(d => !d.valid);
    if (invalidDrafts.length > 0) {
      return errorResponse("Some drafts are invalid", 400, {
        invalid: invalidDrafts.map(d => ({ draftId: d.draftId, errors: d.errors })),
      });
    }

    // Import valid drafts
    const results = [];
    for (const draft of selectedDrafts.filter(d => d.valid)) {
      try {
        // Check for duplicates
        const db = (await import("@/lib/db/client")).getDb();
        const { eq, and } = await import("drizzle-orm");
        const { trips } = await import("@/lib/db/schema");
        
        const existing = await db.query.trips.findFirst({
          where: (t, { eq, and }) =>
            and(
              eq(t.userId, user.id),
              eq(t.title, draft.data!.title),
              eq(t.startDate, draft.data!.startDate),
              eq(t.endDate, draft.data!.endDate)
            ),
        });

        if (existing) {
          results.push({
            draftId: draft.draftId,
            status: "duplicate",
            tripId: existing.id,
          });
          continue;
        }

        // Import using the migration utility
        const { createTripFromM1 } = await import("@/lib/migration/m1-to-m2");
        const tripId = await createTripFromM1(user.id, draft.data!);
        
        results.push({
          draftId: draft.draftId,
          status: "success",
          tripId,
        });
      } catch (err) {
        results.push({
          draftId: draft.draftId,
          status: "failed",
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    return NextResponse.json({
      results,
      summary: {
        total: results.length,
        succeeded: results.filter(r => r.status === "success").length,
        failed: results.filter(r => r.status === "failed").length,
        duplicates: results.filter(r => r.status === "duplicate").length,
      },
    });
  } catch (error) {
    console.error("Failed to import drafts:", error);
    if (error instanceof Error && error.message.startsWith("UNAUTHORIZED")) {
      return errorResponse(error.message, 401);
    }
    return errorResponse("Failed to import drafts", 500);
  }
}