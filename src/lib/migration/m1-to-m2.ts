import { createId } from "@paralleldrive/cuid2";
import { z } from "zod";
import { getDb, schema } from "@/lib/db/client";

// M1 Trip schema (localStorage format)
const M1DestinationSchema = z.object({
  id: z.string(),
  city: z.string(),
  country: z.string(),
  coordinates: z.object({ lat: z.number(), lng: z.number() }),
  arrivalDate: z.string(),
  departureDate: z.string(),
  timezone: z.string(),
});

const M1TransportSchema = z.object({
  id: z.string(),
  type: z.enum(["flight", "train", "bus", "car", "ferry", "transfer"]),
  from: z.string(),
  to: z.string(),
  departure: z.string(),
  arrival: z.string(),
  provider: z.string().optional(),
  reference: z.string().optional(),
  flightData: z.any().optional(),
  deepLink: z.string().optional(),
  notes: z.string().optional(),
});

const M1AccommodationSchema = z.object({
  id: z.string(),
  propertyId: z.string(),
  propertyName: z.string(),
  roomId: z.string(),
  roomName: z.string(),
  checkIn: z.string(),
  checkOut: z.string(),
  address: z.string(),
  coordinates: z.object({ lat: z.number(), lng: z.number() }),
  totalPrice: z.object({ amount: z.number(), currency: z.string() }),
  confirmation: z.string().optional(),
  deepLink: z.string().optional(),
  notes: z.string().optional(),
});

const M1ActivitySchema = z.object({
  id: z.string(),
  day: z.number().int().min(1),
  title: z.string(),
  description: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  location: z.string().optional(),
  coordinates: z.object({ lat: z.number(), lng: z.number() }).optional(),
  type: z.enum(["sightseeing", "dining", "experience", "transfer", "free-time", "meeting", "other"]),
  cost: z.object({ amount: z.number(), currency: z.string() }).optional(),
  bookingRef: z.string().optional(),
  deepLink: z.string().optional(),
  researchIds: z.array(z.string()).default([]),
  notes: z.string().optional(),
});

const M1ResearchSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string().url(),
  source: z.string(),
  snippet: z.string(),
  type: z.enum(["article", "guide", "forum", "video", "official", "blog", "review"]),
  retrievedAt: z.string(),
  savedAt: z.string(),
  tags: z.array(z.string()).default([]),
  day: z.number().int().min(1).optional(),
  isVerified: z.boolean().default(false),
  confidence: z.number().min(0).max(1).default(0.5),
  domain: z.string().optional(),
  author: z.string().optional(),
  readingTime: z.number().int().min(0).optional(),
  imageUrl: z.string().url().optional(),
});

const M1CurrencySchema = z.object({
  baseCurrency: z.string().length(3),
  localCurrency: z.string().length(3),
  rate: z.any().optional(),
  lastUpdated: z.string().optional(),
});

export const M1TripSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  description: z.string().optional(),
  coverImage: z.string().url().optional(),
  startDate: z.string().date(),
  endDate: z.string().date(),
  timezone: z.string(),
  status: z.enum(["draft", "planning", "confirmed", "in-progress", "completed", "cancelled"]),
  destinations: z.array(M1DestinationSchema),
  transport: z.array(M1TransportSchema),
  accommodations: z.array(M1AccommodationSchema),
  activities: z.array(M1ActivitySchema),
  research: z.array(M1ResearchSchema),
  currency: M1CurrencySchema,
  collaborators: z.array(z.object({
    id: z.string(),
    name: z.string(),
    email: z.string().email(),
    role: z.enum(["owner", "editor", "viewer"]),
  })).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  shareToken: z.string().nullable().optional(),
  shareExpiresAt: z.string().datetime().nullable().optional(),
});

export type M1Trip = z.infer<typeof M1TripSchema>;

export interface MigrationResult {
  draftId: string;
  status: "success" | "duplicate" | "invalid" | "failed";
  tripId?: string;
  errors?: z.ZodIssue[];
  error?: string;
}

export interface MigrationSummary {
  results: MigrationResult[];
  total: number;
  succeeded: number;
  failed: number;
  duplicates: number;
  invalid: number;
}

/**
 * Get all localStorage drafts for a user
 */
export function getLocalStorageDrafts(userId: string): M1Trip[] {
  if (typeof window === "undefined") return [];
  
  try {
    const data = localStorage.getItem("span-trips");
    if (!data) return [];
    
    const trips = JSON.parse(data);
    return trips.filter((t: any) => t.id.startsWith("trip-") || t.id.startsWith("demo-"));
  } catch {
    return [];
  }
}

/**
 * Validate M1 trip data with Zod
 */
export function validateM1Trip(trip: unknown): { success: boolean; data?: M1Trip; errors?: z.ZodIssue[] } {
  const result = M1TripSchema.safeParse(trip);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, errors: result.error.issues };
}

/**
 * Check for duplicate trip (same title, dates, user)
 */
export async function findDuplicateTrip(userId: string, trip: M1Trip): Promise<string | null> {
  const db = getDb();
  const existing = await db.query.trips.findFirst({
    where: (t, { eq, and }) =>
      and(
        eq(t.userId, userId),
        eq(t.title, trip.title),
        eq(t.startDate, trip.startDate),
        eq(t.endDate, trip.endDate)
      ),
  });
  return existing?.id ?? null;
}

/**
 * Convert M1 trip to M2 format and create in database
 */
export async function createTripFromM1(userId: string, trip: M1Trip): Promise<string> {
  const db = getDb();

  // Create trip
  const result = await db.insert(schema.trips).values({
    id: createId(),
    userId,
    title: trip.title,
    description: trip.description,
    coverImage: trip.coverImage,
    startDate: trip.startDate,
    endDate: trip.endDate,
    timezone: trip.timezone,
    status: trip.status,
    baseCurrency: trip.currency.baseCurrency,
    localCurrency: trip.currency.localCurrency,
  }).returning();

  const newTrip = result[0];
  if (!newTrip) {
    throw new Error("Failed to create trip");
  }

  // Migrate destinations
  if (trip.destinations.length > 0) {
    const destValues = trip.destinations.map((d, i) => ({
      id: createId(),
      tripId: newTrip.id,
      position: i,
      city: d.city,
      country: d.country,
      lat: d.coordinates.lat.toString(),
      lng: d.coordinates.lng.toString(),
      timezone: d.timezone,
      arrivalDate: d.arrivalDate,
      departureDate: d.departureDate,
    }));
    await db.insert(schema.destinations).values(destValues);
  }

  // Migrate transports
  if (trip.transport.length > 0) {
    const transportValues = trip.transport.map(t => ({
      id: createId(),
      tripId: newTrip.id,
      type: t.type,
      from: t.from,
      to: t.to,
      departure: new Date(t.departure),
      arrival: new Date(t.arrival),
      provider: t.provider,
      reference: t.reference,
      flightData: t.flightData,
      deepLink: t.deepLink,
      notes: t.notes,
    }));
    await db.insert(schema.transports).values(transportValues);
  }

  // Migrate accommodations
  if (trip.accommodations.length > 0) {
    const accValues = trip.accommodations.map(a => ({
      id: createId(),
      tripId: newTrip.id,
      propertyId: a.propertyId,
      propertyName: a.propertyName,
      roomId: a.roomId,
      roomName: a.roomName,
      checkIn: new Date(a.checkIn),
      checkOut: new Date(a.checkOut),
      address: a.address,
      lat: a.coordinates.lat.toString(),
      lng: a.coordinates.lng.toString(),
      totalPriceCents: Math.round(a.totalPrice.amount * 100), // Convert to cents
      currency: a.totalPrice.currency,
      confirmation: a.confirmation,
      deepLink: a.deepLink,
      notes: a.notes,
    }));
    await db.insert(schema.accommodations).values(accValues);
  }

  // Migrate activities
  if (trip.activities.length > 0) {
    // Group by day for position calculation
    const activitiesByDay = new Map<number, typeof trip.activities>();
    for (const activity of trip.activities) {
      if (!activitiesByDay.has(activity.day)) {
        activitiesByDay.set(activity.day, []);
      }
      activitiesByDay.get(activity.day)!.push(activity);
    }

    const activityValues: any[] = [];
    for (const [day, activities] of activitiesByDay) {
      activities.forEach((activity, index) => {
        activityValues.push({
          id: createId(),
          tripId: newTrip.id,
          day: activity.day,
          dayPosition: index,
          title: activity.title,
          description: activity.description,
          startTime: activity.startTime,
          endTime: activity.endTime,
          location: activity.location,
          lat: activity.coordinates?.lat?.toString(),
          lng: activity.coordinates?.lng?.toString(),
          type: activity.type,
          costCents: activity.cost ? Math.round(activity.cost.amount * 100) : null,
          currency: activity.cost?.currency,
          bookingRef: activity.bookingRef,
          deepLink: activity.deepLink,
          researchIds: activity.researchIds,
          notes: activity.notes,
        });
      });
    }
    if (activityValues.length > 0) {
      await db.insert(schema.activities).values(activityValues);
    }
  }

  // Migrate research
  if (trip.research.length > 0) {
    const researchValues = trip.research.map(r => ({
      id: createId(),
      tripId: newTrip.id,
      title: r.title,
      url: r.url,
      source: r.source,
      snippet: r.snippet,
      type: r.type,
      retrievedAt: new Date(r.retrievedAt),
      tags: r.tags,
      day: r.day,
      isVerified: r.isVerified,
      confidence: r.confidence.toString(),
      domain: r.domain,
      author: r.author,
      readingTime: r.readingTime,
      imageUrl: r.imageUrl,
    }));
    await db.insert(schema.researchItems).values(researchValues);
  }

  return newTrip.id;
}

/**
 * Run full migration for a user
 */
export async function migrateM1ToM2(userId: string): Promise<MigrationSummary> {
  const drafts = getLocalStorageDrafts(userId);
  const results: MigrationResult[] = [];

  for (const draft of drafts) {
    // Validate
    const validation = validateM1Trip(draft);
    if (!validation.success) {
      results.push({
        draftId: draft.id,
        status: "invalid",
        errors: validation.errors ?? [],
      });
      continue;
    }

    const trip = validation.data!;

    // Check for duplicates
    const duplicateId = await findDuplicateTrip(userId, trip);
    if (duplicateId) {
      results.push({
        draftId: draft.id,
        status: "duplicate",
        tripId: duplicateId,
        errors: [],
      });
      continue;
    }

    // Create trip
    try {
      const tripId = await createTripFromM1(userId, trip);
      results.push({
        draftId: draft.id,
        status: "success",
        tripId,
        errors: [],
      });
    } catch (err) {
      results.push({
        draftId: draft.id,
        status: "failed",
        error: err instanceof Error ? err.message : "Unknown error",
        errors: [],
      });
    }
  }

  return {
    results,
    total: results.length,
    succeeded: results.filter(r => r.status === "success").length,
    failed: results.filter(r => r.status === "failed").length,
    duplicates: results.filter(r => r.status === "duplicate").length,
    invalid: results.filter(r => r.status === "invalid").length,
  };
}

/**
 * Clear localStorage drafts after successful migration confirmation
 */
export function clearMigratedDrafts(userId: string, migratedIds: string[]): void {
  if (typeof window === "undefined") return;
  
  try {
    const data = localStorage.getItem("span-trips");
    if (!data) return;
    
    const trips = JSON.parse(data);
    const remaining = trips.filter((t: any) => !migratedIds.includes(t.id));
    localStorage.setItem("span-trips", JSON.stringify(remaining));
  } catch {
    // Ignore errors
  }
}