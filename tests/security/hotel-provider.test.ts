import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StaySearchParams } from "@/lib/domain/stay";
import { amadeusStayProvider, resetAmadeusCaches } from "@/lib/providers/amadeus";

// Helper to create a proper Response-like mock
function createMockResponse(data: unknown, options: { status?: number; headers?: Record<string, string> } = {}) {
  const { status = 200, headers = {} } = options;
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) => headers[name.toLowerCase()] || null,
    },
    json: () => Promise.resolve(data),
    text: () => Promise.resolve(""),
  };
}

// Mock the Amadeus API
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe("Amadeus Stay Provider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    resetAmadeusCaches();
    process.env["AMADEUS_CLIENT_ID"] = "test_client_id";
    process.env["AMADEUS_CLIENT_SECRET"] = "test_client_secret";
    process.env["AMADEUS_BASE_URL"] = "https://test.api.amadeus.com";
  });

  afterEach(() => {
    vi.useRealTimers();
    delete process.env["AMADEUS_CLIENT_ID"];
    delete process.env["AMADEUS_CLIENT_SECRET"];
    delete process.env["AMADEUS_BASE_URL"];
  });

  const baseHotel = {
    hotelId: "PAR123",
    name: "Hotel Example",
    rating: 4.0,
    cityCode: "PAR",
    address: {
      lines: ["123 Rue de la Paix"],
      postalCode: "75001",
      cityName: "PARIS",
      countryCode: "FR",
    },
    geoCode: { latitude: 48.8566, longitude: 2.3522 },
    distance: { value: 0.5, unit: "KM" },
    media: [
      { uri: "https://example.com/ext1.jpg", category: "EXTERIOR" },
      { uri: "https://example.com/room1.jpg", category: "ROOM" },
    ],
    amenities: ["WIFI", "POOL", "GYM", "RESTAURANT"],
    contact: { phone: "+33123456789", email: "hotel@example.com" },
  };

  const baseOffer = {
    id: "OFFER_123",
    checkInDate: "2027-06-15",
    checkOutDate: "2027-06-19",
    rateCode: "RATE_001",
    rateFamilyEstimated: { code: "FLEX", type: "FLEXIBLE" },
    room: {
      type: "DX1",
      typeEstimated: { category: "DELUXE", beds: 1, bedType: "KING" },
      description: { text: "Deluxe King Room", lang: "EN" },
    },
    guests: { adults: 2 },
    price: {
      currency: "USD",
      base: "400.00",
      taxes: [
        { code: "TAX", amount: "40.00" },
        { code: "FEE", amount: "10.00" },
      ],
      total: "450.00",
      variations: {
        average: { base: "100.00" },
        changes: [{ startDate: "2027-06-15", endDate: "2027-06-19", base: "100.00" }],
      },
    },
    policies: {
      cancellation: {
        description: { text: "Free cancellation until Jun 14, 2027", lang: "EN" },
        deadline: "2027-06-14T18:00:00Z",
        amount: "0.00",
        type: "FREE_CANCELLATION",
      },
      guarantee: { guaranteeType: "CREDIT_CARD", holdIndicator: true },
    },
    self: "https://test.api.amadeus.com/v3/shopping/hotel-offers/OFFER_123",
  };

  function createMockAmadeusOffer(overrides: Record<string, unknown> = {}) {
    return {
      type: "hotel-offers",
      hotel: { ...baseHotel, ...(overrides["hotel"] as Record<string, unknown>) },
      offers: (overrides["offers"] as unknown[]) || [baseOffer],
      ...overrides,
    };
  }

  function createMockTokenResponse() {
    return createMockResponse({
      access_token: "test_token",
      token_type: "Bearer",
      expires_in: 1800,
    });
  }

  function createMockCityResponse() {
    return createMockResponse({
      data: [
        {
          type: "location",
          subType: "CITY",
          name: "Paris",
          iataCode: "PAR",
          address: { cityName: "PARIS", countryCode: "FR" },
          geoCode: { latitude: 48.8566, longitude: 2.3522 },
        },
      ],
    });
  }

  function createMockOffersResponse(offers: unknown[]) {
    return createMockResponse({ data: offers });
  }

  function createMockSingleOfferResponse() {
    return createMockResponse({
      type: "hotel-offers",
      hotel: baseHotel,
      offers: [baseOffer],
    });
  }

  async function runSearch(params: StaySearchParams) {
    const searchPromise = amadeusStayProvider.search(params);
    await vi.runAllTimersAsync();
    const result = await searchPromise;
    return result;
  }

  const defaultSearchParams: StaySearchParams = {
    destination: "Paris",
    checkIn: "2027-06-15",
    checkOut: "2027-06-19",
    guests: 2,
    rooms: 1,
    propertyTypes: [],
    amenities: [],
  };

  describe("search", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.useFakeTimers();
      resetAmadeusCaches();
      process.env["AMADEUS_CLIENT_ID"] = "test_client_id";
      process.env["AMADEUS_CLIENT_SECRET"] = "test_client_secret";
      process.env["AMADEUS_BASE_URL"] = "https://test.api.amadeus.com";
    });

    afterEach(() => {
      vi.useRealTimers();
      delete process.env["AMADEUS_CLIENT_ID"];
      delete process.env["AMADEUS_CLIENT_SECRET"];
      delete process.env["AMADEUS_BASE_URL"];
    });

    it("validates required parameters", async () => {
      await expect(
        amadeusStayProvider.search({
          destination: "",
          checkIn: "2027-06-15",
          checkOut: "2027-06-19",
        } as StaySearchParams)
      ).rejects.toThrow("Missing required search parameters");
    });

    it("validates check-in date not in past", async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const dateStr = yesterday.toISOString().split("T")[0]!;

      await expect(
        amadeusStayProvider.search({
          destination: "Paris",
          checkIn: dateStr,
          checkOut: "2027-06-19",
          guests: 2,
          rooms: 1,
          propertyTypes: [],
          amenities: [],
        })
      ).rejects.toThrow("Check-in date must be today or in the future");
    });

    it("validates check-out after check-in", async () => {
      await expect(
        amadeusStayProvider.search({
          destination: "Paris",
          checkIn: "2027-06-19",
          checkOut: "2027-06-15",
          guests: 2,
          rooms: 1,
          propertyTypes: [],
          amenities: [],
        })
      ).rejects.toThrow("Check-out date must be after check-in date");
    });

    it("validates guests range", async () => {
      await expect(
        amadeusStayProvider.search({
          destination: "Paris",
          checkIn: "2027-06-15",
          checkOut: "2027-06-19",
          guests: 11,
          rooms: 1,
          propertyTypes: [],
          amenities: [],
        })
      ).rejects.toThrow("Guests must be between 1 and 10");
    });

    it("validates rooms range", async () => {
      await expect(
        amadeusStayProvider.search({
          destination: "Paris",
          checkIn: "2027-06-15",
          checkOut: "2027-06-19",
          guests: 2,
          rooms: 6,
          propertyTypes: [],
          amenities: [],
        })
      ).rejects.toThrow("Rooms must be between 1 and 5");
    });

    it("returns mapped properties on success", async () => {
      const offer = createMockAmadeusOffer();

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([offer]));

      const result = await runSearch({
        ...defaultSearchParams,
        destination: "Paris",
        checkIn: "2027-06-15",
        checkOut: "2027-06-19",
        guests: 2,
        rooms: 1,
      });

      expect(result.properties).toHaveLength(1);
      const property = result.properties[0];
      expect(property).toBeDefined();
      if (!property) return;

      expect(property.id).toBe("PAR123");
      expect(property.name).toBe("Hotel Example");
      expect(property.source).toBe("amadeus");
      expect(property.isDemo).toBe(false);
      expect(property.rating).toBe(4.0);
      expect(property.type).toBe("hotel");
      expect(property.location.city).toBe("PARIS");
      expect(property.location.country).toBe("FR");
      expect(property.location.coordinates.lat).toBe(48.8566);
      expect(property.location.coordinates.lng).toBe(2.3522);
      expect(property.images).toHaveLength(2);
      expect(property.amenities).toContain("wifi");
      expect(property.amenities).toContain("pool");
      expect(property.rooms).toHaveLength(1);
      expect(property.rooms[0]?.name).toBe("Deluxe King Room");
      expect(property.rooms[0]?.pricePerNight.amount).toBe(100);
      expect(property.rooms[0]?.totalPrice.amount).toBe(450);
      expect(property.rooms[0]?.pricePerNight.currency).toBe("USD");
      expect(property.rooms[0]?.isRefundable).toBe(true);
      expect(property.rooms[0]?.cancellationPolicy).toContain("Free cancellation");
      expect(property.deepLink).toBe("https://test.api.amadeus.com/v3/shopping/hotel-offers/OFFER_123");
    }, 10000);

    it("maps multiple properties correctly", async () => {
      const offer1 = createMockAmadeusOffer({
        hotel: { ...baseHotel, hotelId: "PAR123", name: "Hotel One" },
        offers: [{ ...baseOffer, id: "OFFER_1", price: { ...baseOffer.price, total: "500.00", variations: { average: { base: "125.00" } } } }],
      });
      const offer2 = createMockAmadeusOffer({
        hotel: { ...baseHotel, hotelId: "PAR456", name: "Hotel Two" },
        offers: [{ ...baseOffer, id: "OFFER_2", price: { ...baseOffer.price, total: "300.00", variations: { average: { base: "75.00" } } } }],
      });

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([offer1, offer2]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(2);
      expect(result.properties[0]?.name).toBe("Hotel Two");
      expect(result.properties[1]?.name).toBe("Hotel One");
    }, 10000);

    it("maps multiple room types per property", async () => {
      const offer = createMockAmadeusOffer({
        offers: [
          { ...baseOffer, id: "OFFER_STD", room: { ...baseOffer.room, type: "STD1", description: { text: "Standard Room", lang: "EN" } }, price: { ...baseOffer.price, total: "300.00", variations: { average: { base: "75.00" } } } },
          { ...baseOffer, id: "OFFER_DLX", room: { ...baseOffer.room, type: "DLX1", description: { text: "Deluxe Room", lang: "EN" } }, price: { ...baseOffer.price, total: "500.00", variations: { average: { base: "125.00" } } } },
          { ...baseOffer, id: "OFFER_SUT", room: { ...baseOffer.room, type: "SUT1", description: { text: "Suite", lang: "EN" } }, price: { ...baseOffer.price, total: "800.00", variations: { average: { base: "200.00" } } } },
        ],
      });

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([offer]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(1);
      const property = result.properties[0];
      expect(property).toBeDefined();
      if (!property) return;
      expect(property.rooms).toHaveLength(3);
      expect(property.rooms[0]?.name).toBe("Standard Room");
      expect(property.rooms[1]?.name).toBe("Deluxe Room");
      expect(property.rooms[2]?.name).toBe("Suite");
    }, 10000);

    it("preserves original currency", async () => {
      const offer = createMockAmadeusOffer({
        offers: [{ ...baseOffer, price: { ...baseOffer.price, currency: "EUR", total: "420.00", variations: { average: { base: "105.00" } } } }],
      });

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([offer]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(1);
      const property = result.properties[0];
      expect(property).toBeDefined();
      if (!property) return;
      expect(property.rooms[0]?.pricePerNight.currency).toBe("EUR");
      expect(property.rooms[0]?.totalPrice.currency).toBe("EUR");
    }, 10000);

    it("includes taxes and fees in breakdown", async () => {
      const offer = createMockAmadeusOffer({
        offers: [{ ...baseOffer, price: { ...baseOffer.price, base: "350.00", taxes: [{ code: "TAX", amount: "35.00" }, { code: "FEE", amount: "15.00" }], total: "400.00", variations: { average: { base: "87.50" } } } }],
      });

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([offer]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(1);
      const property = result.properties[0];
      expect(property).toBeDefined();
      if (!property) return;
      const room = property.rooms[0];
      expect(room).toBeDefined();
      if (!room) return;
      expect(room.totalPrice.amount).toBe(400);
    }, 10000);

    it("maps cancellation policy correctly", async () => {
      const offer = createMockAmadeusOffer({
        offers: [{ ...baseOffer, policies: { cancellation: { description: { text: "Non-refundable", lang: "EN" }, deadline: "2027-06-15T18:00:00Z", amount: "400.00", type: "NON_REFUNDABLE" }, guarantee: { guaranteeType: "CREDIT_CARD", holdIndicator: true } } }],
      });

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([offer]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(1);
      const property = result.properties[0];
      expect(property).toBeDefined();
      if (!property) return;
      expect(property.rooms[0]?.isRefundable).toBe(false);
      expect(property.rooms[0]?.cancellationPolicy).toBe("Non-refundable");
    }, 10000);

    it("maps amenities correctly", async () => {
      const offer = createMockAmadeusOffer({
        hotel: { ...baseHotel, amenities: ["WIFI", "POOL", "SPA", "PARKING", "AIR_CONDITIONING", "PET_FRIENDLY"] },
      });

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([offer]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(1);
      const property = result.properties[0];
      expect(property).toBeDefined();
      if (!property) return;
      expect(property.amenities).toContain("wifi");
      expect(property.amenities).toContain("pool");
      expect(property.amenities).toContain("spa");
      expect(property.amenities).toContain("parking");
      expect(property.amenities).toContain("air-conditioning");
      expect(property.amenities).toContain("pet-friendly");
    }, 10000);

    it("maps images with EXTERIOR first", async () => {
      const offer = createMockAmadeusOffer({
        hotel: {
          ...baseHotel,
          media: [
            { uri: "https://example.com/lobby.jpg", category: "LOBBY" },
            { uri: "https://example.com/ext.jpg", category: "EXTERIOR" },
            { uri: "https://example.com/room.jpg", category: "ROOM" },
          ],
        },
      });

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([offer]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(1);
      const property = result.properties[0];
      expect(property).toBeDefined();
      if (!property) return;
      expect(property.images[0]).toBe("https://example.com/ext.jpg");
      expect(property.images[1]).toBe("https://example.com/room.jpg");
      expect(property.images[2]).toBe("https://example.com/lobby.jpg");
    }, 10000);

    it("infers property type from name/amenities", async () => {
      const hostelOffer = createMockAmadeusOffer({
        hotel: { ...baseHotel, name: "Backpackers Hostel", amenities: ["WIFI", "HOSTEL"] },
      });
      const resortOffer = createMockAmadeusOffer({
        hotel: { ...baseHotel, hotelId: "PAR456", name: "Beach Resort", amenities: ["WIFI", "RESORT", "POOL"] },
      });
      const apartmentOffer = createMockAmadeusOffer({
        hotel: { ...baseHotel, hotelId: "PAR789", name: "City Apartments", amenities: ["WIFI", "KITCHEN"] },
      });

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([hostelOffer, resortOffer, apartmentOffer]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(3);
      const types = result.properties.map(p => p.type).sort();
      expect(types).toContain("hostel");
      expect(types).toContain("resort");
      expect(types).toContain("apartment");
    }, 10000);

    it("applies client-side filters", async () => {
      const offer1 = createMockAmadeusOffer({
        hotel: { ...baseHotel, hotelId: "PAR123", name: "Cheap Hotel" },
        offers: [{ ...baseOffer, id: "OFFER_1", price: { ...baseOffer.price, total: "200.00", variations: { average: { base: "50.00" } } } }],
      });
      const offer2 = createMockAmadeusOffer({
        hotel: { ...baseHotel, hotelId: "PAR456", name: "Expensive Hotel" },
        offers: [{ ...baseOffer, id: "OFFER_2", price: { ...baseOffer.price, total: "1600.00", variations: { average: { base: "400.00" } } } }],
      });

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([offer1, offer2]));

      const result = await runSearch({
        ...defaultSearchParams,
        maxPrice: 300,
      });

      expect(result.properties).toHaveLength(1);
      expect(result.properties[0]?.name).toBe("Cheap Hotel");
    }, 10000);

    it("returns empty results when no properties match", async () => {
      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(0);
    }, 10000);

    it("handles malformed response gracefully", async () => {
      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockResponse({ data: [{ invalid: "data" }] }));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(0);
    }, 10000);

    it("falls back to demo when credentials missing", async () => {
      delete process.env["AMADEUS_CLIENT_ID"];

      await expect(
        amadeusStayProvider.search({
          destination: "Paris",
          checkIn: "2027-06-15",
          checkOut: "2027-06-19",
          guests: 2,
          rooms: 1,
          propertyTypes: [],
          amenities: [],
        })
      ).rejects.toThrow("Amadeus credentials not configured");
    }, 10000);

    it("handles 429 rate limit with retry", async () => {
      const offer = createMockAmadeusOffer();

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockResponse({}, { status: 429, headers: { "retry-after": "1" } }))
        .mockResolvedValueOnce(createMockOffersResponse([offer]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(1);
    }, 10000);

    it("handles 5xx server error with retry", async () => {
      const offer = createMockAmadeusOffer();

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockResponse({}, { status: 500 }))
        .mockResolvedValueOnce(createMockOffersResponse([offer]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(1);
    }, 10000);

    it("rejects unknown city", async () => {
      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockResponse({ data: [] }));

      await expect(
        amadeusStayProvider.search({
          destination: "UnknownCityXYZ",
          checkIn: "2027-06-15",
          checkOut: "2027-06-19",
          guests: 2,
          rooms: 1,
          propertyTypes: [],
          amenities: [],
        })
      ).rejects.toThrow("City not found");
    }, 10000);
  });

  describe("getById", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.useFakeTimers();
      resetAmadeusCaches();
      process.env["AMADEUS_CLIENT_ID"] = "test_client_id";
      process.env["AMADEUS_CLIENT_SECRET"] = "test_client_secret";
      process.env["AMADEUS_BASE_URL"] = "https://test.api.amadeus.com";
    });

    afterEach(() => {
      vi.useRealTimers();
      delete process.env["AMADEUS_CLIENT_ID"];
      delete process.env["AMADEUS_CLIENT_SECRET"];
      delete process.env["AMADEUS_BASE_URL"];
    });

    it("returns null for invalid ID", async () => {
      const result = await amadeusStayProvider.getById("");
      expect(result).toBeNull();
    });

    it("returns null for non-offer ID (hotel ID)", async () => {
      const result = await amadeusStayProvider.getById("PAR123");
      expect(result).toBeNull();
    });

    it("returns null for 404", async () => {
      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockResponse({}, { status: 404 }));

      const result = await amadeusStayProvider.getById("OFFER_NOTFOUND");
      expect(result).toBeNull();
    }, 10000);

    it("maps property correctly on success", async () => {
      const singleOfferResponse = createMockSingleOfferResponse();

      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(singleOfferResponse);

      const result = await amadeusStayProvider.getById("OFFER_123");
      expect(result).not.toBeNull();
      if (!result) return;
      expect(result.id).toBe("PAR123");
      expect(result.source).toBe("amadeus");
      expect(result.isDemo).toBe(false);
    }, 10000);
  });

  describe("demo fallback behavior", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.useFakeTimers();
      resetAmadeusCaches();
      process.env["AMADEUS_CLIENT_ID"] = "test_client_id";
      process.env["AMADEUS_CLIENT_SECRET"] = "test_client_secret";
      process.env["AMADEUS_BASE_URL"] = "https://test.api.amadeus.com";
    });

    afterEach(() => {
      vi.useRealTimers();
      delete process.env["AMADEUS_CLIENT_ID"];
      delete process.env["AMADEUS_CLIENT_SECRET"];
      delete process.env["AMADEUS_BASE_URL"];
    });

    it("throws on auth failure to trigger demo fallback", async () => {
      process.env["AMADEUS_CLIENT_ID"] = "invalid";
      process.env["AMADEUS_CLIENT_SECRET"] = "invalid";

      const mockResponse = createMockResponse({}, { status: 401 });
      mockResponse.text = () => Promise.resolve("Unauthorized");
      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      await expect(
        amadeusStayProvider.search({
          destination: "Paris",
          checkIn: "2027-06-15",
          checkOut: "2027-06-19",
          guests: 2,
          rooms: 1,
          propertyTypes: [],
          amenities: [],
        })
      ).rejects.toThrow("Amadeus auth failed: 401 Unauthorized");
    }, 10000);

    it("throws on network timeout to trigger demo fallback", async () => {
      global.fetch = vi.fn().mockRejectedValue(new DOMException("Timeout", "AbortError"));

      await expect(
        amadeusStayProvider.search({
          destination: "Paris",
          checkIn: "2027-06-15",
          checkOut: "2027-06-19",
          guests: 2,
          rooms: 1,
          propertyTypes: [],
          amenities: [],
        })
      ).rejects.toThrow("Timeout");
    }, 10000);
  });

  describe("save-to-trip integration", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.useFakeTimers();
      resetAmadeusCaches();
      process.env["AMADEUS_CLIENT_ID"] = "test_client_id";
      process.env["AMADEUS_CLIENT_SECRET"] = "test_client_secret";
      process.env["AMADEUS_BASE_URL"] = "https://test.api.amadeus.com";
    });

    afterEach(() => {
      vi.useRealTimers();
      delete process.env["AMADEUS_CLIENT_ID"];
      delete process.env["AMADEUS_CLIENT_SECRET"];
      delete process.env["AMADEUS_BASE_URL"];
    });

    it("property has unique ID for duplicate detection", async () => {
      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([createMockAmadeusOffer()]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(1);
      const property = result.properties[0];
      expect(property).toBeDefined();
      if (!property) return;
      expect(property.id).toBe("PAR123");
      expect(typeof property.id).toBe("string");
      expect(property.id.length).toBeGreaterThan(0);
    }, 10000);

    it("property has deepLink for booking reference", async () => {
      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([createMockAmadeusOffer()]));

      const result = await runSearch(defaultSearchParams);

      expect(result.properties).toHaveLength(1);
      const property = result.properties[0];
      expect(property).toBeDefined();
      if (!property) return;
      expect(property.deepLink).toContain("amadeus.com");
    }, 10000);
  });

  describe("token caching", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.useFakeTimers();
      resetAmadeusCaches();
      process.env["AMADEUS_CLIENT_ID"] = "test_client_id";
      process.env["AMADEUS_CLIENT_SECRET"] = "test_client_secret";
      process.env["AMADEUS_BASE_URL"] = "https://test.api.amadeus.com";
    });

    afterEach(() => {
      vi.useRealTimers();
      delete process.env["AMADEUS_CLIENT_ID"];
      delete process.env["AMADEUS_CLIENT_SECRET"];
      delete process.env["AMADEUS_BASE_URL"];
    });

    it("caches token and reuses it", async () => {
      const offer = createMockAmadeusOffer();
      const mockFetchSpy = vi.fn()
        .mockResolvedValueOnce(createMockTokenResponse())
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([offer]))
        // Second search - token should be cached, so no token call
        .mockResolvedValueOnce(createMockCityResponse())
        .mockResolvedValueOnce(createMockOffersResponse([offer]));
      global.fetch = mockFetchSpy;

      await runSearch(defaultSearchParams);

      // Second search should reuse token
      await runSearch(defaultSearchParams);

      // Token endpoint should only be called once
      const tokenCalls = mockFetchSpy.mock.calls.filter(call =>
        call[0].includes("/oauth2/token")
      );
      expect(tokenCalls).toHaveLength(1);
    }, 10000);
  });
});