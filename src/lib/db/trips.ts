import { createId } from "@paralleldrive/cuid2";
import { createHash } from "crypto";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb, schema } from "./client";
import { accommodations, activities, destinations, researchItems, shareTokens, transports, tripCollaborators, trips } from "./schema";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateShareToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const base64url = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
  return `span_share_${base64url}`;
}

export function generateInvitationToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const base64url = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
  return `span_invite_${base64url}`;
}

// ============================================================================
// Trip CRUD
// ============================================================================

export async function createTrip(data: Omit<typeof schema.trips.$inferInsert, "id" | "createdAt" | "updatedAt">) {
  const db = getDb();
  const [trip] = await db.insert(schema.trips).values({
    ...data,
    id: (await import("@paralleldrive/cuid2")).createId(),
  }).returning();
  return trip;
}

export async function getTripById(id: string) {
  const db = getDb();
  // Fetch trip first
  const trip = await db.query.trips.findFirst({
    where: (t, { eq }) => eq(t.id, id),
  });
  if (!trip) return null;

  // Fetch relations separately to avoid type issues
  const [destinationsList, transportsList, accommodationsList, activitiesList, researchItemsList, collaboratorsList] = await Promise.all([
    db.query.destinations.findMany({
      where: (d, { eq }) => eq(d.tripId, id),
      orderBy: (d, { asc }) => asc(d.position),
    }),
    db.query.transports.findMany({
      where: (t, { eq }) => eq(t.tripId, id),
      orderBy: (t, { asc }) => asc(t.departure),
    }),
    db.query.accommodations.findMany({
      where: (a, { eq }) => eq(a.tripId, id),
    }),
    db.query.activities.findMany({
      where: (a, { eq }) => eq(a.tripId, id),
      orderBy: (a, { asc }) => [asc(a.day), asc(a.dayPosition)],
    }),
    db.query.researchItems.findMany({
      where: (r, { eq }) => eq(r.tripId, id),
      orderBy: (r, { desc }) => desc(r.savedAt),
    }),
    db.query.tripCollaborators.findMany({
      where: (c, { eq }) => eq(c.tripId, id),
    }),
  ]);

  return {
    ...trip,
    destinations: destinationsList,
    transports: transportsList,
    accommodations: accommodationsList,
    activities: activitiesList,
    researchItems: researchItemsList,
    collaborators: collaboratorsList,
  };
}

export async function getTripsByUserId(userId: string, options?: { status?: string; limit?: number; offset?: number }) {
  const db = getDb();
  const conditions = [eq(schema.trips.userId, userId)];
  if (options?.status) {
    conditions.push(eq(schema.trips.status, options.status as any));
  }
  const tripsResult = await db.query.trips.findMany({
    where: (t, { eq, and }) => and(...conditions),
    orderBy: (t, { desc }) => desc(t.updatedAt),
    limit: options?.limit ?? 20,
    offset: options?.offset ?? 0,
  });
  
  // Fetch destinations for each trip
  const tripsWithDestinations = await Promise.all(
    tripsResult.map(async (trip) => {
      const destinationsList = await db.query.destinations.findMany({
        where: (d, { eq }) => eq(d.tripId, trip.id),
        orderBy: (d, { asc }) => asc(d.position),
      });
      return { ...trip, destinations: destinationsList };
    })
  );
  
  return tripsWithDestinations;
}

export async function updateTrip(id: string, userId: string, data: Partial<typeof schema.trips.$inferInsert>) {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, id) });
  if (!trip) throw new Error("Trip not found");
  if (trip.userId !== userId) throw new Error("UNAUTHORIZED");
  const [updated] = await db.update(schema.trips)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(schema.trips.id, id))
    .returning();
  return updated!;
}

export async function deleteTrip(id: string, userId: string) {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, id) });
  if (!trip) throw new Error("Trip not found");
  if (trip.userId !== userId) throw new Error("UNAUTHORIZED");
  await db.delete(schema.trips).where(eq(schema.trips.id, id));
  return { success: true };
}

// ============================================================================
// Destinations
// ============================================================================

export async function addDestination(tripId: string, userId: string, data: Omit<typeof schema.destinations.$inferInsert, "id" | "tripId" | "createdAt">) {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, tripId) });
  if (!trip) throw new Error("Trip not found");
  if (trip.userId !== userId) throw new Error("UNAUTHORIZED");
  const maxPos = await db.query.destinations.findFirst({
    where: (d, { eq }) => eq(d.tripId, tripId),
    orderBy: (d, { desc }) => desc(d.position),
  });
  const position = (maxPos?.position ?? -1) + 1;
  const [dest] = await db.insert(schema.destinations).values({
    ...data,
    tripId,
    position,
    id: (await import("@paralleldrive/cuid2")).createId(),
  }).returning();
  return dest;
}

export async function updateDestination(id: string, userId: string, data: Partial<typeof schema.destinations.$inferInsert>) {
  const db = getDb();
  const dest = await db.query.destinations.findFirst({ where: (d, { eq }) => eq(d.id, id) });
  if (!dest) throw new Error("Destination not found");
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, dest.tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  const [updated] = await db.update(schema.destinations)
    .set(data)
    .where(eq(schema.destinations.id, id))
    .returning();
  return updated!;
}

export async function deleteDestination(id: string, userId: string) {
  const db = getDb();
  const dest = await db.query.destinations.findFirst({ where: (d, { eq }) => eq(d.id, id) });
  if (!dest) throw new Error("Destination not found");
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, dest.tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  await db.delete(schema.destinations).where(eq(schema.destinations.id, id));
  // Reorder positions
  const remaining = await db.query.destinations.findMany({
    where: (d, { eq }) => eq(d.tripId, dest.tripId),
    orderBy: (d, { asc }) => asc(d.position),
  });
  for (let i = 0; i < remaining.length; i++) {
    const item = remaining[i];
    if (item) {
      await db.update(schema.destinations)
        .set({ position: i })
        .where(eq(schema.destinations.id, item.id));
    }
  }
  return { success: true };
}

export async function reorderDestinations(tripId: string, userId: string, destinationIds: string[]) {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  for (let i = 0; i < destinationIds.length; i++) {
    const id = destinationIds[i]!;
    await db.update(schema.destinations)
      .set({ position: i })
      .where(eq(schema.destinations.id, id));
  }
  return { success: true };
}

// ============================================================================
// Transports
// ============================================================================

export async function addTransport(tripId: string, userId: string, data: Omit<typeof schema.transports.$inferInsert, "id" | "tripId" | "createdAt">) {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, tripId) });
  if (!trip) throw new Error("Trip not found");
  if (trip.userId !== userId) throw new Error("UNAUTHORIZED");
  const [transport] = await db.insert(schema.transports).values({
    ...data,
    tripId,
    id: (await import("@paralleldrive/cuid2")).createId(),
  }).returning();
  return transport;
}

export async function updateTransport(id: string, userId: string, data: Partial<typeof schema.transports.$inferInsert>) {
  const db = getDb();
  const transport = await db.query.transports.findFirst({ where: (t, { eq }) => eq(t.id, id) });
  if (!transport) throw new Error("Transport not found");
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, transport.tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  const [updated] = await db.update(schema.transports)
    .set(data)
    .where(eq(schema.transports.id, id))
    .returning();
  return updated!;
}

export async function deleteTransport(id: string, userId: string) {
  const db = getDb();
  const transport = await db.query.transports.findFirst({ where: (t, { eq }) => eq(t.id, id) });
  if (!transport) throw new Error("Transport not found");
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, transport.tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  await db.delete(schema.transports).where(eq(schema.transports.id, id));
  return { success: true };
}

// ============================================================================
// Accommodations
// ============================================================================

export async function addAccommodation(tripId: string, userId: string, data: Omit<typeof schema.accommodations.$inferInsert, "id" | "tripId" | "createdAt">) {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, tripId) });
  if (!trip) throw new Error("Trip not found");
  if (trip.userId !== userId) throw new Error("UNAUTHORIZED");
  const [accommodation] = await db.insert(schema.accommodations).values({
    ...data,
    tripId,
    id: (await import("@paralleldrive/cuid2")).createId(),
  }).returning();
  return accommodation;
}

export async function updateAccommodation(id: string, userId: string, data: Partial<typeof schema.accommodations.$inferInsert>) {
  const db = getDb();
  const acc = await db.query.accommodations.findFirst({ where: (a, { eq }) => eq(a.id, id) });
  if (!acc) throw new Error("Accommodation not found");
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, acc.tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  const [updated] = await db.update(schema.accommodations)
    .set(data)
    .where(eq(schema.accommodations.id, id))
    .returning();
  return updated!;
}

export async function deleteAccommodation(id: string, userId: string) {
  const db = getDb();
  const acc = await db.query.accommodations.findFirst({ where: (a, { eq }) => eq(a.id, id) });
  if (!acc) throw new Error("Accommodation not found");
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, acc.tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  await db.delete(schema.accommodations).where(eq(schema.accommodations.id, id));
  return { success: true };
}

// ============================================================================
// Activities
// ============================================================================

export async function addActivity(tripId: string, userId: string, data: Omit<typeof schema.activities.$inferInsert, "id" | "tripId" | "createdAt">) {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, tripId) });
  if (!trip) throw new Error("Trip not found");
  if (trip.userId !== userId) throw new Error("UNAUTHORIZED");
  const maxPos = await db.query.activities.findFirst({
    where: (a, { eq, and }) => and(eq(a.tripId, tripId), eq(a.day, data.day)),
    orderBy: (a, { desc }) => desc(a.dayPosition),
  });
  const dayPosition = (maxPos?.dayPosition ?? -1) + 1;
  const [activity] = await db.insert(schema.activities).values({
    ...data,
    tripId,
    dayPosition,
    id: (await import("@paralleldrive/cuid2")).createId(),
  }).returning();
  return activity;
}

export async function updateActivity(id: string, userId: string, data: Partial<typeof schema.activities.$inferInsert>) {
  const db = getDb();
  const activity = await db.query.activities.findFirst({ where: (a, { eq }) => eq(a.id, id) });
  if (!activity) throw new Error("Activity not found");
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, activity.tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  const [updated] = await db.update(schema.activities)
    .set(data)
    .where(eq(schema.activities.id, id))
    .returning();
  return updated!;
}

export async function deleteActivity(id: string, userId: string) {
  const db = getDb();
  const activity = await db.query.activities.findFirst({ where: (a, { eq }) => eq(a.id, id) });
  if (!activity) throw new Error("Activity not found");
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, activity.tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  await db.delete(schema.activities).where(eq(schema.activities.id, id));
  // Reorder positions
  const remaining = await db.query.activities.findMany({
    where: (a, { eq, and }) => and(eq(a.tripId, activity.tripId), eq(a.day, activity.day)),
    orderBy: (a, { asc }) => asc(a.dayPosition),
  });
  for (let i = 0; i < remaining.length; i++) {
    const item = remaining[i];
    if (item) {
      await db.update(schema.activities)
        .set({ dayPosition: i })
        .where(eq(schema.activities.id, item.id));
    }
  }
  return { success: true };
}

export async function reorderActivities(tripId: string, userId: string, activityIds: string[]) {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  for (let i = 0; i < activityIds.length; i++) {
    const id = activityIds[i]!;
    await db.update(schema.activities)
      .set({ dayPosition: i })
      .where(eq(schema.activities.id, id));
  }
  return { success: true };
}

// ============================================================================
// Research Items
// ============================================================================

export async function addResearch(tripId: string, userId: string, data: Omit<typeof schema.researchItems.$inferInsert, "id" | "tripId" | "savedAt" | "createdAt">) {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, tripId) });
  if (!trip) throw new Error("Trip not found");
  if (trip.userId !== userId) throw new Error("UNAUTHORIZED");
  const [item] = await db.insert(schema.researchItems).values({
    ...data,
    tripId,
    id: (await import("@paralleldrive/cuid2")).createId(),
  }).returning();
  return item;
}

export async function updateResearch(id: string, userId: string, data: Partial<typeof schema.researchItems.$inferInsert>) {
  const db = getDb();
  const item = await db.query.researchItems.findFirst({ where: (r, { eq }) => eq(r.id, id) });
  if (!item) throw new Error("Research item not found");
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, item.tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  const [updated] = await db.update(schema.researchItems)
    .set(data)
    .where(eq(schema.researchItems.id, id))
    .returning();
  return updated!;
}

export async function deleteResearch(id: string, userId: string) {
  const db = getDb();
  const item = await db.query.researchItems.findFirst({ where: (r, { eq }) => eq(r.id, id) });
  if (!item) throw new Error("Research item not found");
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, item.tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  await db.delete(schema.researchItems).where(eq(schema.researchItems.id, id));
  return { success: true };
}

// ============================================================================
// Collaborators
// ============================================================================

export async function addCollaborator(tripId: string, userId: string, collaboratorEmail: string, role: "editor" | "viewer") {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, tripId) });
  if (!trip) throw new Error("Trip not found");
  if (trip.userId !== userId) throw new Error("UNAUTHORIZED");
  // TODO: Lookup user by email
  // For now, assume userId is the collaborator's ID
  const [collaborator] = await db.insert(schema.tripCollaborators).values({
    tripId,
    userId: collaboratorEmail, // TODO: resolve email to user ID
    role: role,
  }).returning();
  return collaborator;
}

export async function removeCollaborator(tripId: string, userId: string, collaboratorId: string) {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, tripId) });
  if (!trip) throw new Error("Trip not found");
  if (trip.userId !== userId) throw new Error("UNAUTHORIZED");
  await db.delete(schema.tripCollaborators)
    .where(and(eq(schema.tripCollaborators.tripId, tripId), eq(schema.tripCollaborators.userId, collaboratorId)));
  return { success: true };
}

// ============================================================================
// Share Tokens
// ============================================================================

export async function createShareToken(tripId: string, userId: string, expiresAt?: Date) {
  const db = getDb();
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, tripId) });
  if (!trip) throw new Error("Trip not found");
  if (trip.userId !== userId) throw new Error("UNAUTHORIZED");
  
  const tokenValue = (await import("@paralleldrive/cuid2")).createId();
  const tokenHash = hashToken(tokenValue);
  
  const [token] = await db.insert(schema.shareTokens).values({
    tokenHash,
    tripId,
    role: "viewer",
    expiresAt: expiresAt ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    createdBy: userId,
  }).returning();
  
  // Return the raw token (only time it's exposed) along with the stored record
  return { ...token, token: tokenValue };
}

export async function getTripByShareToken(token: string) {
  const db = getDb();
  const tokenHash = hashToken(token);
  const shareToken = await db.query.shareTokens.findFirst({
    where: (st, { eq }) => eq(st.tokenHash, tokenHash),
    with: { trip: true },
  });
  if (!shareToken) return null;
  if (shareToken.revokedAt) return null;
  if (shareToken.expiresAt && new Date(shareToken.expiresAt) < new Date()) {
    return null; // Expired
  }
  return shareToken.trip;
}

export async function revokeShareToken(token: string, userId: string) {
  const db = getDb();
  const tokenHash = hashToken(token);
  const shareToken = await db.query.shareTokens.findFirst({ where: (st, { eq }) => eq(st.tokenHash, tokenHash) });
  if (!shareToken) throw new Error("Share token not found");
  const trip = await db.query.trips.findFirst({ where: (t, { eq }) => eq(t.id, shareToken.tripId) });
  if (!trip || trip.userId !== userId) throw new Error("UNAUTHORIZED");
  await db.update(schema.shareTokens)
    .set({ revokedAt: new Date() })
    .where(eq(schema.shareTokens.tokenHash, tokenHash));
  return { success: true };
}