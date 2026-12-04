import { createId } from "@paralleldrive/cuid2";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// ============================================================================
// Enums
// ============================================================================

export const tripStatusEnum = pgEnum("trip_status", [
  "draft",
  "planning",
  "confirmed",
  "in-progress",
  "completed",
  "cancelled",
]);

export const tripRoleEnum = pgEnum("trip_role", ["owner", "editor", "viewer"]);
export const transportTypeEnum = pgEnum("transport_type", [
  "flight",
  "train",
  "bus",
  "car",
  "ferry",
  "transfer",
]);
export const activityTypeEnum = pgEnum("activity_type", [
  "sightseeing",
  "dining",
  "experience",
  "transfer",
  "free-time",
  "meeting",
  "other",
]);
export const researchTypeEnum = pgEnum("research_type", [
  "article",
  "guide",
  "forum",
  "video",
  "official",
  "blog",
  "review",
]);

// ============================================================================
// Users (managed by Clerk)
// ============================================================================

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(), // Clerk user ID
    email: text("email").notNull().unique(),
    name: text("name"),
    imageUrl: text("image_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    emailIdx: uniqueIndex("users_email_idx").on(table.email),
  })
);

// ============================================================================
// Trips
// ============================================================================

export const trips = pgTable(
  "trips",
  {
    id: text("id").primaryKey().$defaultFn(() => createId()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    coverImage: text("cover_image"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    timezone: text("timezone").notNull().default("UTC"),
    status: tripStatusEnum("status").notNull().default("planning"),
    baseCurrency: varchar("base_currency", { length: 3 }).notNull().default("USD"),
    localCurrency: varchar("local_currency", { length: 3 }).notNull().default("EUR"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
    shareToken: text("share_token").unique(),
    shareExpiresAt: timestamp("share_expires_at", { withTimezone: true }),
  },
  (table) => ({
    userIdIdx: index("trips_user_id_idx").on(table.userId),
    statusIdx: index("trips_status_idx").on(table.status),
    shareTokenIdx: uniqueIndex("trips_share_token_idx").on(table.shareToken),
    createdAtIdx: index("trips_created_at_idx").on(table.createdAt),
  })
);

// ============================================================================
// Destinations
// ============================================================================

export const destinations = pgTable(
  "destinations",
  {
    id: text("id").primaryKey().$defaultFn(() => createId()),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    city: text("city").notNull(),
    country: text("country").notNull(),
    lat: numeric("lat", { precision: 10, scale: 7 }).notNull(),
    lng: numeric("lng", { precision: 10, scale: 7 }).notNull(),
    timezone: text("timezone").notNull(),
    arrivalDate: date("arrival_date").notNull(),
    departureDate: date("departure_date").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    tripIdIdx: index("destinations_trip_id_idx").on(table.tripId),
    positionIdx: index("destinations_position_idx").on(table.tripId, table.position),
  })
);

// ============================================================================
// Transports
// ============================================================================

export const transports = pgTable(
  "transports",
  {
    id: text("id").primaryKey().$defaultFn(() => createId()),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    type: transportTypeEnum("type").notNull(),
    from: text("from_location").notNull(),
    to: text("to_location").notNull(),
    departure: timestamp("departure", { withTimezone: true }).notNull(),
    arrival: timestamp("arrival", { withTimezone: true }).notNull(),
    provider: text("provider"),
    reference: text("reference"),
    flightData: jsonb("flight_data"),
    deepLink: text("deep_link"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    tripIdIdx: index("transports_trip_id_idx").on(table.tripId),
    departureIdx: index("transports_departure_idx").on(table.departure),
  })
);

// ============================================================================
// Accommodations
// ============================================================================

export const accommodations = pgTable(
  "accommodations",
  {
    id: text("id").primaryKey().$defaultFn(() => createId()),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    propertyId: text("property_id").notNull(),
    propertyName: text("property_name").notNull(),
    roomId: text("room_id").notNull(),
    roomName: text("room_name").notNull(),
    checkIn: timestamp("check_in", { withTimezone: true }).notNull(),
    checkOut: timestamp("check_out", { withTimezone: true }).notNull(),
    address: text("address").notNull(),
    lat: numeric("lat", { precision: 10, scale: 7 }).notNull(),
    lng: numeric("lng", { precision: 10, scale: 7 }).notNull(),
    totalPriceCents: integer("total_price_cents").notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),
    confirmation: text("confirmation"),
    deepLink: text("deep_link"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    tripIdIdx: index("accommodations_trip_id_idx").on(table.tripId),
  })
);

// ============================================================================
// Activities
// ============================================================================

export const activities = pgTable(
  "activities",
  {
    id: text("id").primaryKey().$defaultFn(() => createId()),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    day: integer("day").notNull(),
    dayPosition: integer("day_position").notNull().default(0),
    title: text("title").notNull(),
    description: text("description"),
    startTime: time("start_time"),
    endTime: time("end_time"),
    location: text("location"),
    lat: numeric("lat", { precision: 10, scale: 7 }),
    lng: numeric("lng", { precision: 10, scale: 7 }),
    type: activityTypeEnum("type").notNull(),
    costCents: integer("cost_cents"),
    currency: varchar("currency", { length: 3 }),
    bookingRef: text("booking_ref"),
    deepLink: text("deep_link"),
    researchIds: text("research_ids").array().default([]),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    tripIdIdx: index("activities_trip_id_idx").on(table.tripId),
    dayIdx: index("activities_day_idx").on(table.tripId, table.day, table.dayPosition),
  })
);

// ============================================================================
// Research Items
// ============================================================================

export const researchItems = pgTable(
  "research_items",
  {
    id: text("id").primaryKey().$defaultFn(() => createId()),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    url: text("url").notNull(),
    source: text("source").notNull(),
    snippet: text("snippet"),
    type: researchTypeEnum("type").notNull(),
    retrievedAt: timestamp("retrieved_at", { withTimezone: true }).notNull(),
    savedAt: timestamp("saved_at", { withTimezone: true }).defaultNow().notNull(),
    tags: text("tags").array().default([]),
    day: integer("day"),
    isVerified: boolean("is_verified").default(false),
    confidence: numeric("confidence", { precision: 3, scale: 2 }).default("0.5"),
    domain: text("domain"),
    author: text("author"),
    readingTime: integer("reading_time"),
    imageUrl: text("image_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    tripIdIdx: index("research_items_trip_id_idx").on(table.tripId),
    dayIdx: index("research_items_day_idx").on(table.tripId, table.day),
  })
);

// ============================================================================
// Currency Preferences
// ============================================================================

export const currencyPreferences = pgTable(
  "currency_preferences",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    baseCurrency: varchar("base_currency", { length: 3 }).notNull().default("USD"),
    localCurrency: varchar("local_currency", { length: 3 }).notNull().default("EUR"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  }
);

// ============================================================================
// Trip Collaborators
// ============================================================================

export const tripCollaborators = pgTable(
  "trip_collaborators",
  {
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("viewer"),
    invitedAt: timestamp("invited_at", { withTimezone: true }).defaultNow().notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.tripId, table.userId] }),
    tripIdIdx: index("trip_collaborators_trip_id_idx").on(table.tripId),
    userIdIdx: index("trip_collaborators_user_id_idx").on(table.userId),
  })
);

// ============================================================================
// Share Tokens
// ============================================================================

export const shareTokens = pgTable(
  "share_tokens",
  {
    id: text("id").primaryKey().$defaultFn(() => createId()),
    tokenHash: text("token_hash").notNull().unique(),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("viewer"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    tripIdIdx: index("share_tokens_trip_id_idx").on(table.tripId),
    expiresIdx: index("share_tokens_expires_idx").on(table.expiresAt),
    tokenHashIdx: uniqueIndex("share_tokens_token_hash_idx").on(table.tokenHash),
    createdByIdx: index("share_tokens_created_by_idx").on(table.createdBy),
  })
);

// ============================================================================
// Draft Trips (localStorage fallback)
// ============================================================================

export const draftTrips = pgTable(
  "draft_trips",
  {
    id: text("id").primaryKey().$defaultFn(() => createId()),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    data: jsonb("data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => ({
    userIdIdx: index("draft_trips_user_id_idx").on(table.userId),
    expiresIdx: index("draft_trips_expires_idx").on(table.expiresAt),
  })
);

// ============================================================================
// Webhook Events (for idempotent processing)
// ============================================================================

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: text("id").primaryKey(), // Clerk event ID
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    typeIdx: index("webhook_events_type_idx").on(table.type),
    processedAtIdx: index("webhook_events_processed_at_idx").on(table.processedAt),
  })
);

// ============================================================================
// Invitations (for collaborator management)
// ============================================================================

export const invitations = pgTable(
  "invitations",
  {
    id: text("id").primaryKey().$defaultFn(() => createId()),
    tokenHash: text("token_hash").notNull().unique(),
    tripId: text("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role").notNull().default("viewer"),
    status: text("status").notNull().default("pending"),
    invitedBy: text("invited_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    invitedAt: timestamp("invited_at", { withTimezone: true }).defaultNow().notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    tripIdIdx: index("invitations_trip_id_idx").on(table.tripId),
    emailIdx: index("invitations_email_idx").on(table.email),
    statusIdx: index("invitations_status_idx").on(table.status),
  })
);

// ============================================================================
// Audit Logs
// ============================================================================

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey().$defaultFn(() => createId()),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id").notNull(),
    metadata: jsonb("metadata"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("audit_logs_user_id_idx").on(table.userId),
    resourceIdx: index("audit_logs_resource_idx").on(table.resourceType, table.resourceId),
    createdAtIdx: index("audit_logs_created_at_idx").on(table.createdAt),
  })
);

// ============================================================================
// Type exports
// ============================================================================

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type Trip = typeof trips.$inferSelect;
export type NewTrip = typeof trips.$inferInsert;

export type Destination = typeof destinations.$inferSelect;
export type NewDestination = typeof destinations.$inferInsert;

export type Transport = typeof transports.$inferSelect;
export type NewTransport = typeof transports.$inferInsert;

export type Accommodation = typeof accommodations.$inferSelect;
export type NewAccommodation = typeof accommodations.$inferInsert;

export type Activity = typeof activities.$inferSelect;
export type NewActivity = typeof activities.$inferInsert;

export type ResearchItem = typeof researchItems.$inferSelect;
export type NewResearchItem = typeof researchItems.$inferInsert;

export type CurrencyPreference = typeof currencyPreferences.$inferSelect;
export type NewCurrencyPreference = typeof currencyPreferences.$inferInsert;

export type TripCollaborator = typeof tripCollaborators.$inferSelect;
export type NewTripCollaborator = typeof tripCollaborators.$inferInsert;

export type ShareToken = typeof shareTokens.$inferSelect;
export type NewShareToken = typeof shareTokens.$inferInsert;

export type DraftTrip = typeof draftTrips.$inferSelect;
export type NewDraftTrip = typeof draftTrips.$inferInsert;

export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type NewWebhookEvent = typeof webhookEvents.$inferInsert;

export type Invitation = typeof invitations.$inferSelect;
export type NewInvitation = typeof invitations.$inferInsert;

export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;