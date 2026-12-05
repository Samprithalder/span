import { z } from "zod";

export const StayRoomSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  capacity: z.number().int().min(1),
  pricePerNight: z.object({
    amount: z.number(),
    currency: z.string(),
  }),
  totalPrice: z.object({
    amount: z.number(),
    currency: z.string(),
  }),
  amenities: z.array(z.string()),
  images: z.array(z.string().url()).optional(),
  cancellationPolicy: z.string().optional(),
  isRefundable: z.boolean().default(false),
});

export const StayPropertySchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["hotel", "apartment", "hostel", "resort", "boutique", "villa"]),
  rating: z.number().min(0).max(5).optional(),
  reviewCount: z.number().int().optional(),
  location: z.object({
    address: z.string(),
    city: z.string(),
    country: z.string(),
    coordinates: z.object({
      lat: z.number(),
      lng: z.number(),
    }),
    neighborhood: z.string().optional(),
    distanceToCenter: z.string().optional(),
  }),
  images: z.array(z.string().url()),
  amenities: z.array(z.string()),
  rooms: z.array(StayRoomSchema),
  checkIn: z.string(), // HH:MM
  checkOut: z.string(), // HH:MM
  policies: z.array(z.string()).optional(),
  deepLink: z.string().url(),
  freshness: z.string(), // ISO datetime
  source: z.enum(["demo", "amadeus", "booking", "expedia"]),
  isDemo: z.boolean(),
});

export const StaySearchParamsSchema = z.object({
  destination: z.string().min(2),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guests: z.number().int().min(1).max(10).default(2),
  rooms: z.number().int().min(1).max(5).default(1),
  minPrice: z.number().optional(),
  maxPrice: z.number().optional(),
  propertyTypes: z.array(z.enum(["hotel", "apartment", "hostel", "resort", "boutique", "villa"])).default([]),
  amenities: z.array(z.string()).default([]),
  minRating: z.number().min(0).max(5).optional(),
});

export const StaySearchResultSchema = z.object({
  properties: z.array(StayPropertySchema),
  searchId: z.string(),
  searchedAt: z.string(),
  params: StaySearchParamsSchema,
});

export type StayRoom = z.infer<typeof StayRoomSchema>;
export type StayProperty = z.infer<typeof StayPropertySchema>;
export type StaySearchParams = z.infer<typeof StaySearchParamsSchema>;
export type StaySearchResult = z.infer<typeof StaySearchResultSchema>;

export interface StayProvider {
  search(params: StaySearchParams): Promise<StaySearchResult>;
  getById(id: string): Promise<StayProperty | null>;
}

export const PROPERTY_TYPE_LABELS: Record<StayProperty["type"], string> = {
  hotel: "Hotel",
  apartment: "Apartment",
  hostel: "Hostel",
  resort: "Resort",
  boutique: "Boutique Hotel",
  villa: "Villa",
};

export const AMENITY_ICONS: Record<string, string> = {
  wifi: "wifi",
  pool: "droplets",
  gym: "dumbbell",
  spa: "sparkles",
  restaurant: "utensils",
  bar: "glass-water",
  parking: "parking-circle",
  "air-conditioning": "snowflake",
  "room-service": "bell",
  laundry: "shirt",
  "pet-friendly": "heart",
  "airport-shuttle": "plane",
  breakfast: "coffee",
  balcony: "square",
  kitchen: "chef-hat",
  washer: "washing-machine",
  dryer: "wind",
  elevator: "arrow-up-down",
  "front-desk-24h": "clock",
  safe: "shield",
  "business-center": "briefcase",
};