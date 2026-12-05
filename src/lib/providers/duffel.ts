import { z } from "zod";
import type { FlightOffer, FlightProvider, FlightSearchParams, FlightSearchResult, FlightSegment } from "@/lib/domain/flight";

// ============================================================================
// Duffel API Response Schemas (Zod validation)
// ============================================================================

const DuffelAirportSchema = z.object({
  type: z.literal("airport"),
  code: z.string().length(3),
  name: z.string(),
  city: z.string(),
  city_name: z.string(),
  country_code: z.string().length(2),
  country_name: z.string(),
  timezone: z.string(),
  latitude: z.number(),
  longitude: z.number(),
});

const DuffelCarrierSchema = z.object({
  code: z.string().length(2),
  name: z.string(),
  logo_symbol: z.string().optional(),
  iata_code: z.string().length(2).optional(),
});

const DuffelAircraftSchema = z.object({
  code: z.string(),
  name: z.string(),
}).optional();

const DuffelBaggageSchema = z.object({
  carry_on: z.object({
    included: z.boolean(),
    weight_kg: z.number().optional(),
    dimensions_cm: z.object({
      length: z.number(),
      width: z.number(),
      height: z.number(),
    }).optional(),
  }).optional(),
  checked: z.object({
    included: z.boolean(),
    weight_kg: z.number().optional(),
    pieces: z.number().optional(),
    chargeable: z.boolean().optional(),
  }).optional(),
}).optional();

const DuffelSegmentSchema = z.object({
  id: z.string(),
  origin: DuffelAirportSchema,
  destination: DuffelAirportSchema,
  departing_at: z.string().datetime(),
  arriving_at: z.string().datetime(),
  marketing_carrier: DuffelCarrierSchema,
  operating_carrier: DuffelCarrierSchema.optional(),
  flight_number: z.string(),
  aircraft: DuffelAircraftSchema,
  cabin_class: z.enum(["economy", "premium_economy", "business", "first"]),
  cabin_class_marketing_name: z.string().optional(),
  fare_basis_code: z.string().optional(),
  baggage: DuffelBaggageSchema,
});

const DuffelSliceSchema = z.object({
  id: z.string(),
  origin: DuffelAirportSchema,
  destination: DuffelAirportSchema,
  departing_at: z.string().datetime(),
  arriving_at: z.string().datetime(),
  duration: z.string(), // ISO 8601 duration e.g. "PT7H0M"
  segments: z.array(DuffelSegmentSchema),
});

const DuffelOfferSchema = z.object({
  id: z.string(),
  offer_request_id: z.string(),
  expires_at: z.string().datetime(),
  owner: z.object({
    id: z.string(),
    name: z.string(),
    type: z.string(),
  }),
  total_amount: z.string(),
  total_currency: z.string().length(3),
  base_amount: z.string().optional(),
  tax_amount: z.string().optional(),
  slices: z.array(DuffelSliceSchema),
  // Duffel may include more fields; we allow extra
}).passthrough();

const DuffelOffersResponseSchema = z.object({
  data: z.array(DuffelOfferSchema),
  meta: z.object({
    limit: z.number().optional(),
    after: z.string().optional(),
    before: z.string().optional(),
  }).optional(),
});

const DuffelOfferRequestSchema = z.object({
  data: z.object({
    id: z.string(),
    slices: z.array(z.object({
      id: z.string(),
      origin: z.string().length(3),
      destination: z.string().length(3),
      departure_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    })),
    passengers: z.array(z.object({
      type: z.enum(["adult", "child", "infant"]),
      age: z.number().optional(),
      loyalty_programme_accounts: z.array(z.object({
        airline_code: z.string(),
        account_number: z.string(),
      })).optional(),
    })),
    cabin_class: z.enum(["economy", "premium_economy", "business", "first"]),
  }),
});

const DuffelOfferRequestResponseSchema = z.object({
  data: DuffelOfferRequestSchema,
});

const DuffelErrorResponseSchema = z.object({
  errors: z.array(z.object({
    code: z.string(),
    title: z.string(),
    detail: z.string().optional(),
    source: z.object({
      parameter: z.string().optional(),
      pointer: z.string().optional(),
    }).optional(),
  })),
});

// ============================================================================
// Configuration
// ============================================================================

const DUFFEL_BASE_URL = "https://api.duffel.com/air";

const REQUEST_TIMEOUT_MS = parseInt(process.env["FLIGHT_SEARCH_TIMEOUT_MS"] || "45000", 10); // 45s
const MAX_RETRIES = parseInt(process.env["FLIGHT_MAX_RETRIES"] || "2", 10);

// In-memory rate limiter (per user/IP)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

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
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "User-Agent": "Span/1.0 (+https://span.app)",
        "Authorization": `Bearer ${process.env["DUFFEL_API_TOKEN"]}`,
        "Duffel-Version": "v2",
        "Accept-Language": "en",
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
      throw new Error("Rate limited by Duffel");
    }

    if (response.status >= 500) {
      if (retries > 0) {
        await new Promise((r) => setTimeout(r, 500 * (MAX_RETRIES - retries + 1)));
        return fetchWithRetry<T>(url, options, retries - 1);
      }
      throw new Error(`Duffel server error: ${response.status}`);
    }

    if (response.status === 401 || response.status === 403) {
      throw new Error(`Duffel authentication failed: ${response.status}`);
    }

    if (response.status === 400) {
      const errorData = await response.json().catch(() => ({}));
      const errors = errorData.errors || [];
      const details = errors.map((e: any) => e.detail || e.title).join(", ");
      throw new Error(`Duffel bad request: ${details || response.statusText}`);
    }

    if (response.status === 404) {
      throw new Error("Offer not found or expired");
    }

    if (!response.ok) {
      throw new Error(`Duffel API error: ${response.status} ${response.statusText}`);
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
// Domain Mapping Functions
// ============================================================================

function mapCabinClass(duffelCabin: string): "economy" | "premium" | "business" | "first" {
  switch (duffelCabin) {
    case "economy": return "economy";
    case "premium_economy": return "premium";
    case "business": return "business";
    case "first": return "first";
    default: return "economy";
  }
}

function mapAircraft(code: string | undefined): string | undefined {
  if (!code) return undefined;
  const aircraftMap: Record<string, string> = {
    "320": "Airbus A320",
    "321": "Airbus A321",
    "330": "Airbus A330",
    "350": "Airbus A350",
    "737": "Boeing 737",
    "777": "Boeing 777",
    "787": "Boeing 787",
    "319": "Airbus A319",
    "32N": "Airbus A320neo",
    "33N": "Airbus A330neo",
    "7M8": "Boeing 737 MAX 8",
  };
  return aircraftMap[code] || code;
}

function parseDuration(isoDuration: string): number {
  // Parse ISO 8601 duration like "PT7H30M" to minutes
  const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] || "0", 10);
  const minutes = parseInt(match[2] || "0", 10);
  return hours * 60 + minutes;
}

function mapBaggage(duffelBaggage: z.infer<typeof DuffelBaggageSchema> | undefined) {
  if (!duffelBaggage) {
    return {
      carryOn: false,
      checkedBags: 0,
      checkedBagWeight: 23,
      fees: undefined,
    };
  }

  const carryOn = duffelBaggage.carry_on?.included ?? false;
  const checkedIncluded = duffelBaggage.checked?.included ?? false;
  const checkedWeight = duffelBaggage.checked?.weight_kg ?? 23;
  const checkedPieces = duffelBaggage.checked?.pieces ?? 1;

  const fees = [];
  if (duffelBaggage.checked?.chargeable && !checkedIncluded) {
    fees.push({ type: "Checked Bag", amount: 35, currency: "USD" });
  }

  return {
    carryOn,
    checkedBags: checkedIncluded ? checkedPieces : 0,
    checkedBagWeight: checkedWeight,
    fees: fees.length > 0 ? fees : undefined,
  };
}

function mapSegment(duffelSegment: z.infer<typeof DuffelSegmentSchema>): FlightSegment {
  return {
    id: duffelSegment.id,
    carrier: duffelSegment.marketing_carrier.code,
    carrierName: duffelSegment.marketing_carrier.name,
    flightNumber: duffelSegment.flight_number,
    departure: {
      airport: duffelSegment.origin.code,
      airportName: duffelSegment.origin.name,
      city: duffelSegment.origin.city,
      terminal: undefined, // Duffel doesn't provide terminal in segment
      time: duffelSegment.departing_at,
      timezone: duffelSegment.origin.timezone,
    },
    arrival: {
      airport: duffelSegment.destination.code,
      airportName: duffelSegment.destination.name,
      city: duffelSegment.destination.city,
      terminal: undefined,
      time: duffelSegment.arriving_at,
      timezone: duffelSegment.destination.timezone,
    },
    duration: parseDuration(`PT${Math.round((new Date(duffelSegment.arriving_at).getTime() - new Date(duffelSegment.departing_at).getTime()) / 60000)}M`),
    aircraft: mapAircraft(duffelSegment.aircraft?.code),
    cabin: mapCabinClass(duffelSegment.cabin_class),
  };
}

function mapOffer(duffelOffer: z.infer<typeof DuffelOfferSchema>): FlightOffer {
  const segments = duffelOffer.slices.flatMap((slice) => slice.segments.map(mapSegment));
  
  // Calculate total duration from first departure to last arrival
  const allSegments = segments.sort((a, b) => 
    new Date(a.departure.time).getTime() - new Date(b.departure.time).getTime()
  );
  const firstDep = allSegments[0]?.departure.time;
  const lastArr = allSegments[allSegments.length - 1]?.arrival.time;
  const totalDuration = firstDep && lastArr 
    ? Math.round((new Date(lastArr).getTime() - new Date(firstDep).getTime()) / 60000)
    : segments.reduce((sum, s) => sum + s.duration, 0);

  // Calculate stops
  const stops = segments.length - 1;

  // Map baggage
  const firstSlice = duffelOffer.slices[0];
  const firstSegment = firstSlice?.segments[0];
  const baggage = firstSegment ? mapBaggage(firstSegment.baggage) : {
    carryOn: false,
    checkedBags: 0,
    checkedBagWeight: 23,
    fees: undefined,
  };

  // Deep link to Duffel offer
  const deepLink = `https://duffel.com/offers/${duffelOffer.id}`;

  return {
    id: duffelOffer.id,
    segments,
    price: {
      amount: Math.round(parseFloat(duffelOffer.total_amount)),
      currency: duffelOffer.total_currency,
      breakdown: duffelOffer.base_amount && duffelOffer.tax_amount ? [
        { type: "Base Fare", amount: Math.round(parseFloat(duffelOffer.base_amount)) },
        { type: "Taxes & Fees", amount: Math.round(parseFloat(duffelOffer.tax_amount)) },
      ] : undefined,
    },
    baggage,
    totalDuration,
    stops,
    deepLink: `https://duffel.com/offers/${duffelOffer.id}`,
    freshness: new Date().toISOString(),
    source: "duffel",
    isDemo: false,
  };
}

// ============================================================================
// Duffel Provider Implementation
// ============================================================================

export const duffelFlightProvider: FlightProvider = {
  async search(params: FlightSearchParams): Promise<FlightSearchResult> {
    // Extract params with explicit type annotations
    const origin = params.origin;
    const destination = params.destination;
    const departureDate = params.departureDate;
    const returnDate = params.returnDate;
    const passengers = params.passengers;
    const cabin = params.cabin;

    // Type narrowing - ensure departureDate is treated as string (required in FlightSearchParams)
    const depDateStr: string = departureDate;
    
    // Validate required params
    if (!origin || !destination || !departureDate) {
      throw new Error("Missing required search parameters: origin, destination, departureDate");
    }

    // Validate airport codes (3-letter IATA)
    if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination)) {
      throw new Error("Invalid airport code format (must be 3-letter IATA)");
    }

    // Validate date format and not in past
    const depDate = new Date(depDateStr);
    const todayStr = new Date().toISOString().split("T")[0] as string;
    if (isNaN(depDate.getTime()) || depDate < new Date(todayStr)) {
      throw new Error("Departure date must be today or in the future");
    }

    if (returnDate) {
      const returnDateStr: string = returnDate;
      const retDate = new Date(returnDateStr);
      if (retDate <= depDate) {
        throw new Error("Return date must be after departure date");
      }
    }

    // Check rate limit
    const rateLimitKey = `flight_search:${origin}:${destination}:${departureDate}`;
    if (!checkRateLimit(rateLimitKey)) {
      throw new Error("Too many search requests. Please wait a moment.");
    }

    try {
      // Step 1: Create offer request
      const offerRequestBody = {
        data: {
          slices: [
            {
              origin,
              destination,
              departure_date: departureDate,
            },
            ...(returnDate ? [{
              origin: destination,
              destination: origin,
              departure_date: returnDate,
            }] : []),
          ],
          passengers: Array.from({ length: passengers }, () => ({
            type: "adult" as const,
          })),
          cabin_class: cabin === "premium" ? "premium_economy" : cabin,
        }
      };

      const offerRequestResponse = await fetchWithRetry<{ data: any }>(
        `${DUFFEL_BASE_URL}/offer_requests`,
        {
          method: "POST",
          body: JSON.stringify(offerRequestBody),
        }
      );

      const offerRequestId = offerRequestResponse.data.id;

      // Step 2: Poll for offers (Duffel may take a few seconds)
      let offers: any[] = [];
      let attempts = 0;
      const maxPollAttempts = 6; // Up to 30 seconds

      while (attempts < maxPollAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 5000)); // Wait 5s
        attempts++;

        const offersResponse = await fetchWithRetry<{ data: any[] }>(
          `${DUFFEL_BASE_URL}/offers?offer_request_id=${offerRequestId}`
        );

        if (offersResponse.data.length > 0) {
          offers = offersResponse.data;
          break;
        }
      }

      // Map offers to domain model with validation
      const mappedOffers: FlightOffer[] = [];
      for (const offer of offers) {
        try {
          const parsed = DuffelOfferSchema.safeParse(offer);
          if (parsed.success) {
            mappedOffers.push(mapOffer(parsed.data));
          } else {
            console.warn("Skipping invalid offer:", parsed.error);
          }
        } catch (e) {
          console.warn("Error mapping offer:", e);
        }
      }

      // Sort by price
      mappedOffers.sort((a, b) => a.price.amount - b.price.amount);

      return {
        offers: mappedOffers,
        searchId: `search-${Date.now()}`,
        searchedAt: new Date().toISOString(),
        params,
      };
    } catch (error) {
      // Check if it's a validation error we should bubble up
      if (error instanceof Error && (
        error.message.includes("Invalid airport") ||
        error.message.includes("Departure date") ||
        error.message.includes("Return date") ||
        error.message.includes("Too many search requests")
      )) {
        throw error;
      }

      // For other errors, throw to trigger demo fallback
      console.error("Duffel flight search failed:", error);
      throw error;
    }
  },

  async getById(id: string): Promise<FlightOffer | null> {
    if (!id || !id.startsWith("off_")) {
      return null;
    }

    try {
      const response = await fetchWithRetry<{ data: any }>(
        `${DUFFEL_BASE_URL}/offers/${id}`
      );

      return mapOffer(response.data);
    } catch (error) {
      if (error instanceof Error && error.message.includes("404")) {
        return null;
      }
      console.error("Failed to fetch offer by ID:", error);
      return null;
    }
  },
};

// Export for testing
export { DuffelOfferRequestResponseSchema, DuffelOfferSchema, DuffelOffersResponseSchema, mapBaggage, mapCabinClass, mapOffer, mapSegment, parseDuration };