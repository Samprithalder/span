import { z } from "zod";

export const GeocodeResultSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["city", "airport", "region", "country", "poi"]),
  country: z.string(),
  countryCode: z.string().length(2),
  region: z.string().optional(),
  coordinates: z.object({
    lat: z.number(),
    lng: z.number(),
  }),
  timezone: z.string(),
  iataCode: z.string().length(3).optional(),
  aliases: z.array(z.string()).default([]),
  relevance: z.number().min(0).max(1),
});

export const GeocodeSearchParamsSchema = z.object({
  query: z.string().min(2),
  types: z.array(z.enum(["city", "airport", "region", "country", "poi"])).optional(),
  limit: z.number().int().min(1).max(20).default(10),
  bias: z.object({
    lat: z.number(),
    lng: z.number(),
  }).optional(),
});

export const GeocodeSearchResultSchema = z.object({
  results: z.array(GeocodeResultSchema),
  searchId: z.string(),
  searchedAt: z.string(),
  params: GeocodeSearchParamsSchema,
});

export type GeocodeResult = z.infer<typeof GeocodeResultSchema>;
export type GeocodeSearchParams = z.infer<typeof GeocodeSearchParamsSchema>;
export type GeocodeSearchResult = z.infer<typeof GeocodeSearchResultSchema>;

export interface GeocodeProvider {
  search(params: GeocodeSearchParams): Promise<GeocodeSearchResult>;
  reverseGeocode(lat: number, lng: number): Promise<GeocodeResult | null>;
  getById(id: string): Promise<GeocodeResult | null>;
}

export const GEOCODE_TYPE_LABELS: Record<GeocodeResult["type"], string> = {
  city: "City",
  airport: "Airport",
  region: "Region",
  country: "Country",
  poi: "Point of Interest",
};

export const GEOCODE_TYPE_ICONS: Record<GeocodeResult["type"], string> = {
  city: "map-pin",
  airport: "plane",
  region: "map",
  country: "globe",
  poi: "landmark",
};