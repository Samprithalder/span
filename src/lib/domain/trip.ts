import { z } from "zod";
import { FlightOfferSchema } from "./flight";
import { StayProperty, StayRoom } from "./stay";
import { CurrencyConvertResultSchema } from "./currency";

export const TripDestinationSchema = z.object({
  id: z.string(),
  city: z.string(),
  country: z.string(),
  coordinates: z.object({
    lat: z.number(),
    lng: z.number(),
  }),
  arrivalDate: z.string(), // ISO date
  departureDate: z.string(), // ISO date
  timezone: z.string(),
});

export const TripTransportSchema = z.object({
  id: z.string(),
  type: z.enum(["flight", "train", "bus", "car", "ferry", "transfer"]),
  from: z.string(),
  to: z.string(),
  departure: z.string(), // ISO datetime
  arrival: z.string(), // ISO datetime
  provider: z.string().optional(),
  reference: z.string().optional(),
  flightData: FlightOfferSchema.optional(),
  deepLink: z.string().optional(),
  notes: z.string().optional(),
});

export const TripAccommodationSchema = z.object({
  id: z.string(),
  propertyId: z.string(),
  propertyName: z.string(),
  roomId: z.string(),
  roomName: z.string(),
  checkIn: z.string(), // ISO datetime
  checkOut: z.string(), // ISO datetime
  address: z.string(),
  coordinates: z.object({
    lat: z.number(),
    lng: z.number(),
  }),
  totalPrice: z.object({
    amount: z.number(),
    currency: z.string(),
  }),
  confirmation: z.string().optional(),
  deepLink: z.string().optional(),
  notes: z.string().optional(),
});

export const TripActivitySchema = z.object({
  id: z.string(),
  day: z.number().int().min(1),
  title: z.string(),
  description: z.string().optional(),
  startTime: z.string().optional(), // HH:MM
  endTime: z.string().optional(), // HH:MM
  location: z.string().optional(),
  coordinates: z.object({
    lat: z.number(),
    lng: z.number(),
  }).optional(),
  type: z.enum(["sightseeing", "dining", "experience", "transfer", "free-time", "meeting", "other"]),
  cost: z.object({
    amount: z.number(),
    currency: z.string(),
  }).optional(),
  bookingRef: z.string().optional(),
  deepLink: z.string().optional(),
  researchIds: z.array(z.string()).default([]),
  notes: z.string().optional(),
});

export const TripResearchSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string().url(),
  source: z.string(),
  snippet: z.string(),
  type: z.enum(["article", "guide", "forum", "video", "official", "blog", "review"]),
  retrievedAt: z.string(), // ISO datetime
  savedAt: z.string(), // ISO datetime
  tags: z.array(z.string()).default([]),
  day: z.number().int().min(1).optional(),
  isVerified: z.boolean().default(false),
});

export const TripCurrencySchema = z.object({
  baseCurrency: z.string().length(3),
  localCurrency: z.string().length(3),
  rate: CurrencyConvertResultSchema.optional(),
  lastUpdated: z.string().optional(),
});

export const TripSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  coverImage: z.string().url().optional(),
  startDate: z.string(), // ISO date
  endDate: z.string(), // ISO date
  timezone: z.string(),
  status: z.enum(["draft", "planning", "confirmed", "in-progress", "completed", "cancelled"]),
  destinations: z.array(TripDestinationSchema),
  transport: z.array(TripTransportSchema),
  accommodations: z.array(TripAccommodationSchema),
  activities: z.array(TripActivitySchema),
  research: z.array(TripResearchSchema),
  currency: TripCurrencySchema,
  collaborators: z.array(z.object({
    id: z.string(),
    name: z.string(),
    email: z.string().email(),
    role: z.enum(["owner", "editor", "viewer"]),
  })).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
  shareToken: z.string().optional(),
});

export const TripCreateParamsSchema = z.object({
  title: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timezone: z.string(),
  baseCurrency: z.string().length(3),
  localCurrency: z.string().length(3),
});

export type TripDestination = z.infer<typeof TripDestinationSchema>;
export type TripTransport = z.infer<typeof TripTransportSchema>;
export type TripAccommodation = z.infer<typeof TripAccommodationSchema>;
export type TripActivity = z.infer<typeof TripActivitySchema>;
export type TripResearch = z.infer<typeof TripResearchSchema>;
export type TripCurrency = z.infer<typeof TripCurrencySchema>;
export type Trip = z.infer<typeof TripSchema>;
export type TripCreateParams = z.infer<typeof TripCreateParamsSchema>;

export const ACTIVITY_TYPE_LABELS: Record<TripActivity["type"], string> = {
  sightseeing: "Sightseeing",
  dining: "Dining",
  experience: "Experience",
  transfer: "Transfer",
  "free-time": "Free Time",
  meeting: "Meeting",
  other: "Other",
};

export const ACTIVITY_TYPE_ICONS: Record<TripActivity["type"], string> = {
  sightseeing: "landmark",
  dining: "utensils",
  experience: "sparkles",
  transfer: "arrow-right-left",
  "free-time": "coffee",
  meeting: "users",
  other: "circle",
};

export const RESEARCH_TYPE_LABELS: Record<TripResearch["type"], string> = {
  article: "Article",
  guide: "Guide",
  forum: "Forum",
  video: "Video",
  official: "Official",
  blog: "Blog",
  review: "Review",
};

export const RESEARCH_TYPE_ICONS: Record<TripResearch["type"], string> = {
  article: "file-text",
  guide: "book-open",
  forum: "message-square",
  video: "play-circle",
  official: "shield-check",
  blog: "pen-tool",
  review: "star",
};