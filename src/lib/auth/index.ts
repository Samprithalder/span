import { auth, currentUser, clerkClient } from "@clerk/nextjs/server";
import { getDb, schema } from "@/lib/db/client";
import { eq, and } from "drizzle-orm";
import { trips, tripCollaborators } from "@/lib/db/schema";

export interface User {
  id: string;
  email: string;
  name: string | null;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthContext {
  user: User | null;
  isAuthenticated: boolean;
  isDemoMode: boolean;
}

export type TripRole = "owner" | "editor" | "viewer";

export interface TripAccessResult {
  hasAccess: boolean;
  role: TripRole | null;
  trip: typeof schema.trips.$inferSelect | null;
  reason: string | null;
}

/**
 * Check if Clerk is configured
 */
function isClerkConfigured(): boolean {
  return !!(
    process.env["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"] &&
    process.env["CLERK_SECRET_KEY"]
  );
}

/**
 * Get the current user from Clerk, or return null if not authenticated
 * In demo mode (no Clerk config), returns null
 */
export async function getCurrentUser(): Promise<User | null> {
  if (!isClerkConfigured()) {
    return null;
  }

  try {
    const clerkUser = await currentUser();
    if (!clerkUser) return null;

    const primaryEmail = clerkUser.emailAddresses[0]?.emailAddress;
    if (!primaryEmail) return null;

    // Sync user to database
    const db = getDb();
    const result = await db
      .insert(schema.users)
      .values({
        id: clerkUser.id,
        email: primaryEmail,
        name: `${clerkUser.firstName ?? ""} ${clerkUser.lastName ?? ""}`.trim() || null,
        imageUrl: clerkUser.imageUrl,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schema.users.id,
        set: {
          email: primaryEmail,
          name: `${clerkUser.firstName ?? ""} ${clerkUser.lastName ?? ""}`.trim() || null,
          imageUrl: clerkUser.imageUrl,
          updatedAt: new Date(),
        },
      })
      .returning();

    const user = result[0];
    if (!user) return null;

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      imageUrl: user.imageUrl,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  } catch (error) {
    console.error("Failed to get current user:", error);
    return null;
  }
}

/**
 * Get the current user, throwing if not authenticated
 * In demo mode, throws a special error indicating demo mode
 */
export async function requireCurrentUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    if (!isClerkConfigured()) {
      throw new Error("DEMO_MODE: Authentication not configured. Sign in to persist trips.");
    }
    throw new Error("UNAUTHORIZED: You must be signed in to perform this action.");
  }
  return user;
}

/**
 * Get auth context for the current request
 */
export async function getAuthContext(): Promise<AuthContext> {
  const user = await getCurrentUser();
  return {
    user,
    isAuthenticated: !!user,
    isDemoMode: !isClerkConfigured(),
  };
}

/**
 * Check if a user has access to a trip with the specified minimum role
 */
export async function checkTripAccess(
  tripId: string,
  userId: string,
  minimumRole: TripRole = "viewer"
): Promise<TripAccessResult> {
  const db = getDb();

  // First check if trip exists and get owner
  const trip = await db.query.trips.findFirst({
    where: (t, { eq }) => eq(t.id, tripId),
  });

  if (!trip) {
    return { hasAccess: false, role: null, trip: null, reason: "Trip not found" };
  }

  // Owner has full access
  if (trip.userId === userId) {
    return { hasAccess: true, role: "owner", trip, reason: null };
  }

  // Check collaborator role
  const collaborator = await db.query.tripCollaborators.findFirst({
    where: (c, { eq, and }) =>
      and(eq(c.tripId, tripId), eq(c.userId, userId)),
  });

  if (!collaborator) {
    return { hasAccess: false, role: null, trip, reason: "Not a collaborator" };
  }

  const roleHierarchy: Record<TripRole, number> = {
    viewer: 1,
    editor: 2,
    owner: 3,
  };

  const userRole = collaborator.role as TripRole;
  const hasAccess = roleHierarchy[userRole] >= roleHierarchy[minimumRole];

  return {
    hasAccess,
    role: userRole,
    trip,
    reason: hasAccess ? null : `Requires ${minimumRole} role or higher`,
  };
}

/**
 * Check if user can view a trip (viewer or higher)
 */
export async function canViewTrip(tripId: string, userId: string): Promise<TripAccessResult> {
  return checkTripAccess(tripId, userId, "viewer");
}

/**
 * Check if user can edit a trip (editor or higher)
 */
export async function canEditTrip(tripId: string, userId: string): Promise<TripAccessResult> {
  return checkTripAccess(tripId, userId, "editor");
}

/**
 * Require trip access with minimum role, throwing if not authorized
 */
export async function requireTripAccess(
  tripId: string,
  minimumRole: TripRole = "viewer"
): Promise<{ trip: typeof schema.trips.$inferSelect; role: TripRole; user: User }> {
  const user = await requireCurrentUser();
  const access = await checkTripAccess(tripId, user.id, minimumRole);

  if (!access.hasAccess || !access.trip) {
    throw new Error(access.reason || "FORBIDDEN: You don't have access to this trip");
  }

  return { trip: access.trip, role: access.role!, user };
}

/**
 * Get trip with access check - returns trip if user has access, null otherwise
 */
export async function getTripWithAccess(
  tripId: string,
  userId: string | null,
  minimumRole: TripRole = "viewer"
): Promise<{ trip: typeof schema.trips.$inferSelect; role: TripRole } | null> {
  if (!userId) return null;
  const access = await checkTripAccess(tripId, userId, minimumRole);
  if (!access.hasAccess || !access.trip) return null;
  return { trip: access.trip, role: access.role! };
}

/**
 * Demo user for localStorage fallback
 * Used when Clerk is not configured
 */
export const DEMO_USER_ID = "demo-user";

/**
 * Check if we're in demo mode
 */
export function isDemoMode(): boolean {
  return !isClerkConfigured();
}

/**
 * Create a demo trip ID prefix
 */
export function createDemoTripId(): string {
  return `demo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}