import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import { tripCollaborators, trips } from "@/lib/db/schema";
import { auth, clerkClient, currentUser } from "./clerk-shim";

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
  trip: Pick<typeof schema.trips.$inferSelect, "id" | "userId" | "title" | "startDate" | "endDate" | "timezone" | "description" | "coverImage" | "status" | "shareToken" | "shareExpiresAt"> | null;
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
  if (!isClerkConfigured()) {
    throw new Error("DEMO_MODE: Clerk not configured. Add Clerk keys to enable authentication.");
  }

  const { userId } = await auth();
  
  if (!userId) {
    throw new Error("UNAUTHORIZED");
  }

  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }

  return user;
}

/**
 * Check if user has access to a trip
 * Supports owner, editor, viewer roles, and share tokens
 */
export async function checkTripAccess(
  tripId: string,
  userId: string
): Promise<TripAccessResult> {
  const db = getDb();

  // Check if user is the owner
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
    where: (tc, { and, eq }) =>
      and(eq(tc.tripId, tripId), eq(tc.userId, userId)),
    columns: { role: true },
  });

  if (collaborator) {
    return { hasAccess: true, role: collaborator.role as TripRole, trip, reason: null };
  }

  return { hasAccess: false, role: null, trip, reason: "Not a collaborator" };
}

/**
 * Check if user can view a trip (via ownership, collaboration, or share token)
 * This is used for public trip pages
 */
export async function canViewTrip(
  tripId: string,
  userId: string | null
): Promise<TripAccessResult> {
  if (!userId) {
    // Check share token access - handled by API route
    return { hasAccess: false, role: null, trip: null, reason: "Not authenticated" };
  }

  return checkTripAccess(tripId, userId);
}

/**
 * Middleware helper to require trip access with specific role
 * Throws if user doesn't have required role
 */
export async function requireTripAccess(
  tripId: string,
  requiredRole: TripRole = "viewer"
): Promise<{ trip: typeof schema.trips.$inferSelect; user: User; role: TripRole }> {
  const user = await requireCurrentUser();
  const access = await checkTripAccess(tripId, user.id);

  if (!access.hasAccess) {
    throw new Error("NOT_FOUND");
  }

  const roleHierarchy: Record<TripRole, number> = { owner: 3, editor: 2, viewer: 1 };
  if (roleHierarchy[access.role!] < roleHierarchy[requiredRole]) {
    throw new Error("FORBIDDEN");
  }

  // Fetch full trip object
  const db = getDb();
  const fullTrip = await db.query.trips.findFirst({
    where: (t, { eq }) => eq(t.id, tripId),
  });

  if (!fullTrip) {
    throw new Error("NOT_FOUND");
  }

  return { trip: fullTrip, user, role: access.role! };
}

/**
 * Check if user can edit a trip (owner or editor)
 */
export async function canEditTrip(
  tripId: string,
  userId: string
): Promise<boolean> {
  const access = await checkTripAccess(tripId, userId);
  return access.hasAccess && (access.role === "owner" || access.role === "editor");
}

/**
 * Check if user is in demo mode
 */
export function isDemoMode(): boolean {
  return !isClerkConfigured();
}

/**
 * Get auth context for server components
 */
export async function getAuthContext(): Promise<AuthContext> {
  if (!isClerkConfigured()) {
    return { user: null, isAuthenticated: false, isDemoMode: true };
  }

  try {
    const { userId } = await auth();

    if (!userId) {
      return { user: null, isAuthenticated: false, isDemoMode: false };
    }

    const user = await getCurrentUser();
    return { user, isAuthenticated: !!user, isDemoMode: false };
  } catch {
    return { user: null, isAuthenticated: false, isDemoMode: false };
  }
}

/**
 * Demo user ID for testing
 */
export const DEMO_USER_ID = "demo-user";

/**
 * Create a demo trip ID for testing
 */
export function createDemoTripId(): string {
  return `demo-trip-${Date.now()}`;
}