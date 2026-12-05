import { z } from "zod";
import type { StayProperty, StayProvider, StayRoom, StaySearchParams, StaySearchResult } from "@/lib/domain/stay";

// ============================================================================
// Amadeus API Response Schemas (Zod validation)
// ============================================================================

const AmadeusAddressSchema = z.object({
  lines: z.array(z.string()).optional(),
  postalCode: z.string().optional(),
  cityName: z.string().optional(),
  countryCode: z.string().optional(),
});

const AmadeusGeoCodeSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
});

const AmadeusDistanceSchema = z.object({
  value: z.number(),
  unit: z.string(),
});

const AmadeusHotelSchema = z.object({
  hotelId: z.string(),
  name: z.string(),
  rating: z.number().min(0).max(5).optional(),
  cityCode: z.string().optional(),
  address: AmadeusAddressSchema.optional(),
  geoCode: AmadeusGeoCodeSchema.optional(),
  distance: AmadeusDistanceSchema.optional(),
  media: z.array(z.object({
    uri: z.string().url(),
    category: z.string().optional(),
  })).optional(),
  amenities: z.array(z.string()).optional(),
  contact: z.object({
    phone: z.string().optional(),
    email: z.string().optional(),
  }).optional(),
});

const AmadeusPriceSchema = z.object({
  currency: z.string().length(3),
  base: z.string().optional(),
  taxes: z.array(z.object({
    code: z.string(),
    amount: z.string(),
  })).optional(),
  total: z.string(),
  variations: z.object({
    average: z.object({
      base: z.string(),
    }).optional(),
    changes: z.array(z.object({
      startDate: z.string(),
      endDate: z.string(),
      base: z.string(),
    })).optional(),
  }).optional(),
});

const AmadeusRoomSchema = z.object({
  type: z.string(),
  typeEstimated: z.object({
    category: z.string().optional(),
    beds: z.number().optional(),
    bedType: z.string().optional(),
  }).optional(),
  description: z.object({
    text: z.string(),
    lang: z.string(),
  }).optional(),
});

const AmadeusGuestsSchema = z.object({
  adults: z.number().int().min(1),
});

const AmadeusCancellationPolicySchema = z.object({
  description: z.object({
    text: z.string(),
    lang: z.string(),
  }).optional(),
  deadline: z.string().datetime().optional(),
  amount: z.string().optional(),
  type: z.enum(["FREE_CANCELLATION", "NON_REFUNDABLE", "PARTIAL_REFUND"]).optional(),
});

const AmadeusGuaranteeSchema = z.object({
  guaranteeType: z.string().optional(),
  holdIndicator: z.boolean().optional(),
});

const AmadeusPoliciesSchema = z.object({
  cancellation: AmadeusCancellationPolicySchema.optional(),
  guarantee: AmadeusGuaranteeSchema.optional(),
});

const AmadeusOfferSchema = z.object({
  id: z.string(),
  checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rateCode: z.string().optional(),
  rateFamilyEstimated: z.object({
    code: z.string(),
    type: z.string(),
  }).optional(),
  room: AmadeusRoomSchema,
  guests: AmadeusGuestsSchema,
  price: AmadeusPriceSchema,
  policies: AmadeusPoliciesSchema.optional(),
  self: z.string().url().optional(),
});

const AmadeusHotelOfferSchema = z.object({
  type: z.literal("hotel-offers"),
  hotel: AmadeusHotelSchema,
  offers: z.array(AmadeusOfferSchema),
});

// Schema for single offer response (getById)
const AmadeusSingleOfferResponseSchema = z.object({
  data: z.object({
    type: z.literal("hotel-offers"),
    hotel: AmadeusHotelSchema,
    offers: z.array(AmadeusOfferSchema),
  }),
});

const AmadeusHotelOffersResponseSchema = z.object({
  data: z.array(AmadeusHotelOfferSchema),
  meta: z.object({
    count: z.number().optional(),
    links: z.object({
      self: z.string().optional(),
    }).optional(),
  }).optional(),
});

const AmadeusTokenResponseSchema = z.object({
  access_token: z.string(),
  token_type: z.string(),
  expires_in: z.number(),
});

// City lookup schemas
const AmadeusCitySchema = z.object({
  type: z.literal("location"),
  subType: z.string(),
  name: z.string(),
  iataCode: z.string().length(3),
  address: z.object({
    cityName: z.string().optional(),
    countryCode: z.string().optional(),
  }).optional(),
  geoCode: AmadeusGeoCodeSchema.optional(),
});

const AmadeusCityResponseSchema = z.object({
  data: z.array(AmadeusCitySchema),
});

// ============================================================================
// Configuration
// ============================================================================

const AMADEUS_BASE_URL = process.env["AMADEUS_BASE_URL"] || "https://test.api.amadeus.com";

const REQUEST_TIMEOUT_MS = parseInt(process.env["STAY_SEARCH_TIMEOUT_MS"] || "30000", 10); // 30s
const MAX_RETRIES = parseInt(process.env["STAY_MAX_RETRIES"] || "2", 10);

// In-memory token cache
let tokenCache: { token: string; expiresAt: number } | null = null;

// In-memory city code cache (24h TTL)
const cityCodeCache = new Map<string, { code: string; expiresAt: number }>();

// In-memory rate limiter (per user/IP)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

// Reset all caches (for testing)
export function resetAmadeusCaches(): void {
  tokenCache = null;
  cityCodeCache.clear();
  rateLimitMap.clear();
}

function checkRateLimit(key: string, limit = 30, windowMs = 60000): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= limit) {
    return false;
  }

  entry.count++;
  return true;
}

// ============================================================================
// Token Management
// ============================================================================

async function getAccessToken(): Promise<string> {
  const now = Date.now();

  if (tokenCache && tokenCache.expiresAt > now + 60000) { // 1 min buffer
    return tokenCache.token;
  }

  const clientId = process.env["AMADEUS_CLIENT_ID"];
  const clientSecret = process.env["AMADEUS_CLIENT_SECRET"];

  if (!clientId || !clientSecret) {
    throw new Error("Amadeus credentials not configured");
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`${AMADEUS_BASE_URL}/v1/security/oauth2/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const error = await response.text().catch(() => "Unknown error");
      throw new Error(`Amadeus auth failed: ${response.status} ${error}`);
    }

    const data = await response.json();
    const parsed = AmadeusTokenResponseSchema.safeParse(data);

    if (!parsed.success) {
      throw new Error("Invalid token response from Amadeus");
    }

    const token = parsed.data.access_token;
    const expiresIn = parsed.data.expires_in * 1000; // Convert to ms

    tokenCache = {
      token,
      expiresAt: now + expiresIn,
    };

    return token;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Auth request timeout");
    }
    throw error;
  }
}

// ============================================================================
// Fetch with Timeout and Retries
// ============================================================================

async function fetchWithRetry<T>(
  url: string,
  options: RequestInit = {},
  retries = MAX_RETRIES
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const token = await getAccessToken();

    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "Accept": "application/json",
        "Authorization": `Bearer ${token}`,
        ...options.headers,
      },
    });

    clearTimeout(timeoutId);

    if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After");
      const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : 2000;

      if (retries > 0) {
        await new Promise((r) => setTimeout(r, waitMs));
        return fetchWithRetry<T>(url, options, retries - 1);
      }
      throw new Error("Rate limited by Amadeus");
    }

    if (response.status >= 500) {
      if (retries > 0) {
        await new Promise((r) => setTimeout(r, 500 * (MAX_RETRIES - retries + 1)));
        return fetchWithRetry<T>(url, options, retries - 1);
      }
      throw new Error(`Amadeus server error: ${response.status}`);
    }

    if (response.status === 401 || response.status === 403) {
      // Clear token cache to force refresh
      tokenCache = null;
      throw new Error(`Amadeus authentication failed: ${response.status}`);
    }

    if (response.status === 400) {
      const errorData = await response.json().catch(() => ({}));
      const errors = errorData.errors || [];
      const details = errors.map((e: any) => e.detail || e.title).join(", ");
      throw new Error(`Amadeus bad request: ${details || response.statusText}`);
    }

    if (response.status === 404) {
      throw new Error("Property or offer not found");
    }

    if (!response.ok) {
      throw new Error(`Amadeus API error: ${response.status} ${response.statusText}`);
    }

    return response.json() as Promise<T>;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Request timeout");
    }
    throw error;
  }
}

// ============================================================================
// City Code Lookup
// ============================================================================

async function getCityCode(cityName: string): Promise<string> {
  const cacheKey = cityName.toLowerCase();
  const cached = cityCodeCache.get(cacheKey);
  const now = Date.now();

  if (cached && cached.expiresAt > now) {
    return cached.code;
  }

  // Try exact match first
  const url = `${AMADEUS_BASE_URL}/v1/reference-data/locations?subType=CITY&keyword=${encodeURIComponent(cityName)}`;
  const response = await fetchWithRetry<{ data: z.infer<typeof AmadeusCitySchema>[] }>(url);

  // Validate city response
  const parsedCityResponse = AmadeusCityResponseSchema.safeParse(response);
  if (!parsedCityResponse.success || parsedCityResponse.data.data.length === 0) {
    throw new Error(`City not found: ${cityName}`);
  }

  const cityData = parsedCityResponse.data.data;

  // Prefer exact name match
  const exactMatch = cityData.find(
    (c) => c.name.toLowerCase() === cityName.toLowerCase() && c.iataCode
  );
  const city = exactMatch || cityData.find((c) => c.iataCode);

  if (!city?.iataCode) {
    throw new Error(`No IATA code for city: ${cityName}`);
  }

  // Cache for 24 hours
  cityCodeCache.set(cacheKey, {
    code: city.iataCode,
    expiresAt: now + 24 * 60 * 60 * 1000,
  });

  return city.iataCode;
}

// ============================================================================
// Domain Mapping Functions
// ============================================================================

const AMADEUS_TO_AMENITY: Record<string, string> = {
  WIFI: "wifi",
  POOL: "pool",
  GYM: "gym",
  FITNESS_CENTER: "gym",
  SPA: "spa",
  WELLNESS: "spa",
  RESTAURANT: "restaurant",
  BAR: "bar",
  LOUNGE: "bar",
  PARKING: "parking",
  VALET_PARKING: "parking",
  AIR_CONDITIONING: "air-conditioning",
  CLIMATE_CONTROL: "air-conditioning",
  ROOM_SERVICE: "room-service",
  LAUNDRY: "laundry",
  DRY_CLEANING: "laundry",
  BREAKFAST: "breakfast",
  CONTINENTAL_BREAKFAST: "breakfast",
  BALCONY: "balcony",
  TERRACE: "balcony",
  KITCHEN: "kitchen",
  KITCHENETTE: "kitchen",
  WASHER: "washer",
  DRYER: "dryer",
  ELEVATOR: "elevator",
  LIFT: "elevator",
  FRONT_DESK_24H: "front-desk-24h",
  CONCIERGE: "front-desk-24h",
  SAFE: "safe",
  IN_ROOM_SAFE: "safe",
  BUSINESS_CENTER: "business-center",
  MEETING_ROOMS: "business-center",
  PET_FRIENDLY: "pet-friendly",
  AIRPORT_SHUTTLE: "airport-shuttle",
  SHUTTLE_SERVICE: "airport-shuttle",
};

function mapAmensity(amadeusAmenity: string): string {
  return AMADEUS_TO_AMENITY[amadeusAmenity.toUpperCase()] || amadeusAmenity.toLowerCase();
}

function mapHotelType(hotel: z.infer<typeof AmadeusHotelSchema>): StayProperty["type"] {
  // Infer type from name, amenities, rating
  const name = hotel.name.toLowerCase();
  const amenities = hotel.amenities?.map((a) => a.toUpperCase()) || [];

  if (amenities.includes("HOSTEL") || name.includes("hostel")) return "hostel";
  if (amenities.includes("RESORT") || name.includes("resort")) return "resort";
  if (name.includes("villa")) return "villa";
  if (name.includes("boutique") || (hotel.rating && hotel.rating >= 4.5)) return "boutique";
  if (amenities.includes("KITCHEN") || name.includes("apartment") || name.includes("residence")) return "apartment";
  return "hotel";
}

function parsePrice(amount: string): number {
  return Math.round(parseFloat(amount) * 100) / 100; // Keep 2 decimals
}

function mapRoom(offer: z.infer<typeof AmadeusOfferSchema>, nights: number): StayRoom {
  const price = offer.price;
  const basePerNight = price.variations?.average?.base
    ? parsePrice(price.variations.average.base)
    : parsePrice(price.base || "0");

  const totalAmount = parsePrice(price.total);
  const taxes = price.taxes?.reduce((sum, t) => sum + parsePrice(t.amount), 0) || 0;

  const breakdown = [];
  if (basePerNight * nights > 0) {
    breakdown.push({ type: "Base Fare", amount: Math.round(basePerNight * nights) });
  }
  if (taxes > 0) {
    breakdown.push({ type: "Taxes & Fees", amount: Math.round(taxes) });
  }

  const cancellationText = offer.policies?.cancellation?.description?.text;
  const isRefundable = offer.policies?.cancellation?.type === "FREE_CANCELLATION";

  return {
    id: offer.id,
    name: offer.room.description?.text || `Room ${offer.room.type}`,
    description: offer.room.description?.text,
    capacity: offer.guests.adults,
    pricePerNight: {
      amount: Math.round(basePerNight),
      currency: price.currency,
    },
    totalPrice: {
      amount: Math.round(totalAmount),
      currency: price.currency,
    },
    amenities: [], // Room-level amenities not in API
    images: [],
    cancellationPolicy: cancellationText,
    isRefundable,
  };
}

function mapProperty(
  hotelOffer: z.infer<typeof AmadeusHotelOfferSchema>,
  params: StaySearchParams
): StayProperty {
  const hotel = hotelOffer.hotel;
  const nights = Math.ceil(
    (new Date(params.checkOut).getTime() - new Date(params.checkIn).getTime()) / 86400000
  );

  // Map amenities
  const amenities = hotel.amenities?.map(mapAmensity) || [];

  // Map images - prefer EXTERIOR, then ROOM
  const exteriorImages = hotel.media?.filter((m) => m.category === "EXTERIOR").map((m) => m.uri) || [];
  const roomImages = hotel.media?.filter((m) => m.category === "ROOM").map((m) => m.uri) || [];
  const otherImages = hotel.media?.filter((m) => !["EXTERIOR", "ROOM"].includes(m.category || "")).map((m) => m.uri) || [];
  const images = [...exteriorImages, ...roomImages, ...otherImages];

  // Map rooms from offers
  const rooms = hotelOffer.offers.map((offer) => mapRoom(offer, nights));

  // Sort rooms by total price
  rooms.sort((a, b) => a.totalPrice.amount - b.totalPrice.amount);

  const coordinates = hotel.geoCode
    ? { lat: hotel.geoCode.latitude, lng: hotel.geoCode.longitude }
    : { lat: 0, lng: 0 };

  const location = {
    address: hotel.address?.lines?.join(", ") || "",
    city: hotel.address?.cityName || hotel.cityCode || "",
    country: hotel.address?.countryCode || "",
    coordinates,
    neighborhood: undefined,
    distanceToCenter: hotel.distance ? `${hotel.distance.value} ${hotel.distance.unit}` : undefined,
  };

  // Use first offer's self link as deep link
  const deepLink = hotelOffer.offers[0]?.self || `https://amadeus.com/hotels/${hotel.hotelId}`;

  return {
    id: hotel.hotelId,
    name: hotel.name,
    type: mapHotelType(hotel),
    rating: hotel.rating,
    reviewCount: undefined,
    location,
    images,
    amenities,
    rooms,
    checkIn: "15:00",
    checkOut: "11:00",
    policies: [], // Hotel-level policies not in API
    deepLink,
    freshness: new Date().toISOString(),
    source: "amadeus",
    isDemo: false,
  };
}

// ============================================================================
// Amadeus Provider Implementation
// ============================================================================

export const amadeusStayProvider: StayProvider = {
  async search(params: StaySearchParams): Promise<StaySearchResult> {
    // Validate required params
    if (!params.destination || !params.checkIn || !params.checkOut) {
      throw new Error("Missing required search parameters: destination, checkIn, checkOut");
    }

    // Validate date format and not in past
    const checkInDate = new Date(params.checkIn);
    const checkOutDate = new Date(params.checkOut);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (isNaN(checkInDate.getTime()) || checkInDate < today) {
      throw new Error("Check-in date must be today or in the future");
    }

    if (checkOutDate <= checkInDate) {
      throw new Error("Check-out date must be after check-in date");
    }

    // Validate guests/rooms
    if (params.guests < 1 || params.guests > 10) {
      throw new Error("Guests must be between 1 and 10");
    }
    if (params.rooms < 1 || params.rooms > 5) {
      throw new Error("Rooms must be between 1 and 5");
    }

    // Check rate limit
    const rateLimitKey = `stay_search:${params.destination}:${params.checkIn}:${params.checkOut}`;
    if (!checkRateLimit(rateLimitKey)) {
      throw new Error("Too many search requests. Please wait a moment.");
    }

    try {
      // Step 1: Get city code
      const cityCode = await getCityCode(params.destination);

      // Step 2: Search hotel offers
      const searchParams = new URLSearchParams({
        cityCode,
        checkInDate: params.checkIn,
        checkOutDate: params.checkOut,
        adults: String(params.guests),
        roomQuantity: String(params.rooms),
        currency: "USD", // Default to USD, could be configurable
        bestRateOnly: "true",
      });

      const response = await fetchWithRetry<z.infer<typeof AmadeusHotelOffersResponseSchema>>(
        `${AMADEUS_BASE_URL}/v3/shopping/hotel-offers?${searchParams.toString()}`
      );

      // Validate response
      const parsedResponse = AmadeusHotelOffersResponseSchema.safeParse(response);
      if (!parsedResponse.success) {
        console.warn("Invalid hotel offers response:", parsedResponse.error);
        return {
          properties: [],
          searchId: `search-${Date.now()}`,
          searchedAt: new Date().toISOString(),
          params,
        };
      }

      // Map to domain model
      const properties = parsedResponse.data.data
        .map((hotelOffer) => mapProperty(hotelOffer, params))
        .filter((p) => p.rooms.length > 0);

      // Apply client-side filters
      let filtered = properties;

      if (params.minPrice) {
        filtered = filtered.filter((p) =>
          p.rooms.some((r) => r.pricePerNight.amount >= params.minPrice!)
        );
      }
      if (params.maxPrice) {
        filtered = filtered.filter((p) =>
          p.rooms.some((r) => r.pricePerNight.amount <= params.maxPrice!)
        );
      }
      if (params.propertyTypes?.length) {
        filtered = filtered.filter((p) => params.propertyTypes!.includes(p.type));
      }
      if (params.amenities?.length) {
        filtered = filtered.filter((p) =>
          params.amenities!.every((a) => p.amenities.includes(a))
        );
      }
      if (params.minRating) {
        filtered = filtered.filter((p) => (p.rating || 0) >= params.minRating!);
      }

      // Sort by cheapest room total price
      filtered.sort((a, b) => {
        const aMin = Math.min(...a.rooms.map((r) => r.totalPrice.amount));
        const bMin = Math.min(...b.rooms.map((r) => r.totalPrice.amount));
        return aMin - bMin;
      });

      return {
        properties: filtered,
        searchId: `search-${Date.now()}`,
        searchedAt: new Date().toISOString(),
        params,
      };
    } catch (error) {
      // Check if it's a validation error we should bubble up
      if (error instanceof Error && (
        error.message.includes("Check-in date") ||
        error.message.includes("Check-out date") ||
        error.message.includes("guests must be") ||
        error.message.includes("rooms must be") ||
        error.message.includes("City not found") ||
        error.message.includes("Too many search requests")
      )) {
        throw error;
      }

      // For other errors, throw to trigger demo fallback
      console.error("Amadeus stay search failed:", error);
      throw error;
    }
  },

  async getById(id: string): Promise<StayProperty | null> {
    if (!id) {
      return null;
    }

    try {
      // Check if it's an Amadeus hotel ID or offer ID
      const isOfferId = id.startsWith("OFFER_") || id.includes("_");

      if (isOfferId) {
        // Fetch by offer ID
        const response = await fetchWithRetry<z.infer<typeof AmadeusSingleOfferResponseSchema>["data"]>(
          `${AMADEUS_BASE_URL}/v3/shopping/hotel-offers/${encodeURIComponent(id)}`
        );

        // Validate response
        const parsedResponse = AmadeusSingleOfferResponseSchema.safeParse({ data: response });
        if (!parsedResponse.success) {
          console.warn("Invalid single offer response:", parsedResponse.error);
          return null;
        }

        // We need checkIn/checkOut from the offer to calculate nights
        const hotelOffer = parsedResponse.data.data;
        const firstOffer = hotelOffer.offers[0];

        if (!firstOffer) {
          return null;
        }

        const params: StaySearchParams = {
          destination: hotelOffer.hotel.cityCode || "",
          checkIn: firstOffer.checkInDate,
          checkOut: firstOffer.checkOutDate,
          guests: firstOffer.guests.adults,
          rooms: 1,
          propertyTypes: [],
          amenities: [],
        };

        return mapProperty(hotelOffer, params);
      } else {
        // Fetch by hotel ID - need to search with that hotel ID
        // For simplicity, we'll return null as we don't have dates
        // In production, you'd need to store the search context
        return null;
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes("404")) {
        return null;
      }
      console.error("Failed to fetch property by ID:", error);
      return null;
    }
  },
};

// Export for testing
export {
  AmadeusCityResponseSchema,
  AmadeusCitySchema,
  AmadeusHotelOfferSchema,
  AmadeusHotelOffersResponseSchema,
  AmadeusHotelSchema,
  AmadeusOfferSchema,
  getCityCode,
  mapAmensity,
  mapHotelType,
  mapProperty,
  mapRoom,
};