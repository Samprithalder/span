import { z } from "zod";

export const FlightSegmentSchema = z.object({
  id: z.string(),
  carrier: z.string(),
  carrierName: z.string(),
  flightNumber: z.string(),
  departure: z.object({
    airport: z.string(),
    airportName: z.string(),
    city: z.string(),
    terminal: z.string().optional(),
    time: z.string(), // ISO datetime
    timezone: z.string(),
  }),
  arrival: z.object({
    airport: z.string(),
    airportName: z.string(),
    city: z.string(),
    terminal: z.string().optional(),
    time: z.string(), // ISO datetime
    timezone: z.string(),
  }),
  duration: z.number(), // minutes
  aircraft: z.string().optional(),
  cabin: z.enum(["economy", "premium", "business", "first"]),
});

export const BaggageInfoSchema = z.object({
  carryOn: z.boolean(),
  checkedBags: z.number(),
  checkedBagWeight: z.number().optional(), // kg
  fees: z.array(z.object({
    type: z.string(),
    amount: z.number(),
    currency: z.string(),
  })).optional(),
});

export const FlightOfferSchema = z.object({
  id: z.string(),
  segments: z.array(FlightSegmentSchema),
  price: z.object({
    amount: z.number(),
    currency: z.string(),
    breakdown: z.array(z.object({
      type: z.string(),
      amount: z.number(),
    })).optional(),
  }),
  baggage: BaggageInfoSchema,
  totalDuration: z.number(), // minutes
  stops: z.number(),
  deepLink: z.string().url(),
  freshness: z.string(), // ISO datetime
  source: z.enum(["demo", "duffel", "amadeus"]),
  isDemo: z.boolean(),
});

export const FlightSearchParamsSchema = z.object({
  origin: z.string().min(2),
  destination: z.string().min(2),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  passengers: z.number().int().min(1).max(9).default(1),
  cabin: z.enum(["economy", "premium", "business", "first"]).default("economy"),
});

export const FlightSearchResultSchema = z.object({
  offers: z.array(FlightOfferSchema),
  searchId: z.string(),
  searchedAt: z.string(),
  params: FlightSearchParamsSchema,
});

export type FlightSegment = z.infer<typeof FlightSegmentSchema>;
export type BaggageInfo = z.infer<typeof BaggageInfoSchema>;
export type FlightOffer = z.infer<typeof FlightOfferSchema>;
export type FlightSearchParams = z.infer<typeof FlightSearchParamsSchema>;
export type FlightSearchResult = z.infer<typeof FlightSearchResultSchema>;

export interface FlightProvider {
  search(params: FlightSearchParams): Promise<FlightSearchResult>;
  getById(id: string): Promise<FlightOffer | null>;
}

export const CABIN_LABELS: Record<FlightSearchParams["cabin"], string> = {
  economy: "Economy",
  premium: "Premium Economy",
  business: "Business",
  first: "First",
};

export const CABIN_ORDER: FlightSearchParams["cabin"][] = ["economy", "premium", "business", "first"];