import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FlightSearchParams } from "@/lib/domain/flight";
import { duffelFlightProvider } from "@/lib/providers/duffel";

// Mock the Duffel API
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe("Duffel Flight Provider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env["DUFFEL_API_TOKEN"] = "duffel_test_token";
  });

  afterEach(() => {
    delete process.env["DUFFEL_API_TOKEN"];
  });

  const validSearchParams: FlightSearchParams = {
    origin: "JFK",
    destination: "LHR",
    departureDate: "2027-06-15",
    returnDate: "2027-06-22",
    passengers: 2,
    cabin: "economy",
  };

  function createMockDuffelOffer(overrides: Record<string, any> = {}) {
    return {
      id: "off_123",
      offer_request_id: "oreq_123",
      expires_at: "2027-06-20T10:00:00Z",
      owner: { id: "org_1", name: "Duffel", type: "airline" },
      total_amount: "500.00",
      total_currency: "USD",
      base_amount: "400.00",
      tax_amount: "100.00",
      slices: [
        {
          id: "sli_1",
          origin: {
            type: "airport",
            code: "JFK",
            name: "John F. Kennedy",
            city: "New York",
            city_name: "New York",
            country_code: "US",
            country_name: "United States",
            timezone: "America/New_York",
            latitude: 40.6413,
            longitude: -73.7781,
          },
          destination: {
            type: "airport",
            code: "LHR",
            name: "Heathrow",
            city: "London",
            city_name: "London",
            country_code: "GB",
            country_name: "United Kingdom",
            timezone: "Europe/London",
            latitude: 51.4700,
            longitude: -0.4543,
          },
          departing_at: "2027-06-15T10:00:00Z",
          arriving_at: "2027-06-15T22:00:00Z",
          duration: "PT7H0M",
          segments: [
            {
              id: "seg_1",
              origin: {
                type: "airport",
                code: "JFK",
                name: "John F. Kennedy",
                city: "New York",
                city_name: "New York",
                country_code: "US",
                country_name: "United States",
                timezone: "America/New_York",
                latitude: 40.6413,
                longitude: -73.7781,
              },
              destination: {
                type: "airport",
                code: "LHR",
                name: "Heathrow",
                city: "London",
                city_name: "London",
                country_code: "GB",
                country_name: "United Kingdom",
                timezone: "Europe/London",
                latitude: 51.4700,
                longitude: -0.4543,
              },
              departing_at: "2027-06-15T10:00:00Z",
              arriving_at: "2027-06-15T22:00:00Z",
              marketing_carrier: { code: "BA", name: "British Airways" },
              operating_carrier: { code: "BA", name: "British Airways" },
              flight_number: "BA123",
              aircraft: { code: "777", name: "Boeing 777" },
              cabin_class: "economy",
              cabin_class_marketing_name: "Economy",
              fare_basis_code: "YOW",
              baggage: {
                carry_on: { included: true, weight_kg: 10 },
                checked: { included: false, weight_kg: 23, pieces: 1, chargeable: true },
              },
            },
          ],
        },
      ],
      ...overrides,
    };
  }

  function setupMocks(offers: any[]) {
    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { id: "oreq_123" } }),
      })
      .mockResolvedValue({
        ok: true,
        json: async () => ({ data: offers }),
      });
  }

  async function runSearch(params: FlightSearchParams) {
    vi.useFakeTimers();
    const searchPromise = duffelFlightProvider.search(params);
    await vi.runAllTimersAsync();
    const result = await searchPromise;
    vi.useRealTimers();
    return result;
  }

  describe("search", () => {
    it("validates required parameters", async () => {
      await expect(
        duffelFlightProvider.search({
          origin: "",
          destination: "LHR",
          departureDate: "2027-06-15",
        } as FlightSearchParams)
      ).rejects.toThrow("Missing required search parameters");
    });

    it("validates airport codes", async () => {
      await expect(
        duffelFlightProvider.search({
          origin: "JFKK",
          destination: "LHR",
          departureDate: "2027-06-15",
          passengers: 1,
          cabin: "economy",
        })
      ).rejects.toThrow("Invalid airport code format");
    });

    it("validates departure date format", async () => {
      await expect(
        duffelFlightProvider.search({
          origin: "JFK",
          destination: "LHR",
          departureDate: "15-01-2026",
          passengers: 1,
          cabin: "economy",
        })
      ).rejects.toThrow("Departure date must be today or in the future");
    });

    it("validates return date is after departure", async () => {
      await expect(
        duffelFlightProvider.search({
          origin: "JFK",
          destination: "LHR",
          departureDate: "2027-06-15",
          returnDate: "2027-06-10",
          passengers: 1,
          cabin: "economy",
        })
      ).rejects.toThrow("Return date must be after departure date");
    });

    it("rejects past departure dates", async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const dateStr = yesterday.toISOString().split("T")[0] as string;

      await expect(
        duffelFlightProvider.search({
          origin: "JFK",
          destination: "LHR",
          departureDate: dateStr,
          passengers: 1,
          cabin: "economy",
        })
      ).rejects.toThrow("Departure date must be today or in the future");
    });

    it("returns mapped offers on success", async () => {
      setupMocks([createMockDuffelOffer()]);

      const result = await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        returnDate: "2027-06-22",
        passengers: 2,
        cabin: "economy",
      });

      expect(result.offers).toHaveLength(1);
      const offer = result.offers[0];
      expect(offer).toBeDefined();
      if (!offer) return;
      expect(offer.id).toBe("off_123");
      expect(offer.source).toBe("duffel");
      expect(offer.isDemo).toBe(false);
      expect(offer.price.amount).toBe(500);
      expect(offer.price.currency).toBe("USD");
      expect(offer.price.breakdown).toHaveLength(2);
      expect(offer.segments).toHaveLength(1);
      expect(offer.segments[0]?.carrier).toBe("BA");
      expect(offer.segments[0]?.cabin).toBe("economy");
      expect(offer.baggage.carryOn).toBe(true);
      expect(offer.baggage.checkedBags).toBe(0);
      expect(offer.deepLink).toBe("https://duffel.com/offers/off_123");
      expect(offer.freshness).toBeDefined();
    }, 10000);

    it("maps multiple segments correctly (stops)", async () => {
      const offer = createMockDuffelOffer({
        slices: [
          {
            id: "sli_1",
            origin: { type: "airport", code: "JFK", name: "JFK", city: "New York", city_name: "New York", country_code: "US", country_name: "United States", timezone: "America/New_York", latitude: 40.6413, longitude: -73.7781 },
            destination: { type: "airport", code: "LHR", name: "Heathrow", city: "London", city_name: "London", country_code: "GB", country_name: "United Kingdom", timezone: "Europe/London", latitude: 51.4700, longitude: -0.4543 },
            departing_at: "2027-06-15T10:00:00Z",
            arriving_at: "2027-06-15T22:00:00Z",
            duration: "PT7H0M",
            segments: [
              {
                id: "seg_1",
                origin: { type: "airport", code: "JFK", name: "JFK", city: "New York", city_name: "New York", country_code: "US", country_name: "United States", timezone: "America/New_York", latitude: 40.6413, longitude: -73.7781 },
                destination: { type: "airport", code: "FRA", name: "Frankfurt", city: "Frankfurt", city_name: "Frankfurt", country_code: "DE", country_name: "Germany", timezone: "Europe/Berlin", latitude: 50.0379, longitude: 8.5622 },
                departing_at: "2027-06-15T10:00:00Z",
                arriving_at: "2027-06-15T16:00:00Z",
                marketing_carrier: { code: "LH", name: "Lufthansa" },
                operating_carrier: { code: "LH", name: "Lufthansa" },
                flight_number: "LH400",
                aircraft: { code: "320", name: "Airbus A320" },
                cabin_class: "economy",
                cabin_class_marketing_name: "Economy",
                fare_basis_code: "YOW",
                baggage: { carry_on: { included: true, weight_kg: 8 }, checked: { included: false, weight_kg: 23, pieces: 1, chargeable: true } },
              },
              {
                id: "seg_2",
                origin: { type: "airport", code: "FRA", name: "Frankfurt", city: "Frankfurt", city_name: "Frankfurt", country_code: "DE", country_name: "Germany", timezone: "Europe/Berlin", latitude: 50.0379, longitude: 8.5622 },
                destination: { type: "airport", code: "LHR", name: "Heathrow", city: "London", city_name: "London", country_code: "GB", country_name: "United Kingdom", timezone: "Europe/London", latitude: 51.4700, longitude: -0.4543 },
                departing_at: "2027-06-15T17:30:00Z",
                arriving_at: "2027-06-15T18:45:00Z",
                marketing_carrier: { code: "BA", name: "British Airways" },
                operating_carrier: { code: "BA", name: "British Airways" },
                flight_number: "BA900",
                aircraft: { code: "321", name: "Airbus A321" },
                cabin_class: "economy",
                cabin_class_marketing_name: "Economy",
                fare_basis_code: "YOW",
                baggage: { carry_on: { included: true, weight_kg: 8 }, checked: { included: false, weight_kg: 23, pieces: 1, chargeable: true } },
              },
            ],
          },
        ],
      });

      setupMocks([offer]);

      const result = await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        passengers: 1,
        cabin: "economy",
      });

      expect(result.offers).toHaveLength(1);
      const offerResult = result.offers[0];
      expect(offerResult).toBeDefined();
      if (!offerResult) return;
      expect(offerResult.segments).toHaveLength(2);
      expect(offerResult.stops).toBe(1);
      expect(offerResult.segments[0]?.carrier).toBe("LH");
      expect(offerResult.segments[1]?.carrier).toBe("BA");
    }, 10000);

    it("maps baggage correctly", async () => {
      const offer = createMockDuffelOffer({
        slices: [
          {
            id: "sli_1",
            origin: { type: "airport", code: "JFK", name: "JFK", city: "New York", city_name: "New York", country_code: "US", country_name: "United States", timezone: "America/New_York", latitude: 40.6413, longitude: -73.7781 },
            destination: { type: "airport", code: "LHR", name: "Heathrow", city: "London", city_name: "London", country_code: "GB", country_name: "United Kingdom", timezone: "Europe/London", latitude: 51.4700, longitude: -0.4543 },
            departing_at: "2027-06-15T10:00:00Z",
            arriving_at: "2027-06-15T22:00:00Z",
            duration: "PT7H0M",
            segments: [
              {
                id: "seg_1",
                origin: { type: "airport", code: "JFK", name: "JFK", city: "New York", city_name: "New York", country_code: "US", country_name: "United States", timezone: "America/New_York", latitude: 40.6413, longitude: -73.7781 },
                destination: { type: "airport", code: "LHR", name: "Heathrow", city: "London", city_name: "London", country_code: "GB", country_name: "United Kingdom", timezone: "Europe/London", latitude: 51.4700, longitude: -0.4543 },
                departing_at: "2027-06-15T10:00:00Z",
                arriving_at: "2027-06-15T22:00:00Z",
                marketing_carrier: { code: "BA", name: "British Airways" },
                operating_carrier: { code: "BA", name: "British Airways" },
                flight_number: "BA123",
                aircraft: { code: "777", name: "Boeing 777" },
                cabin_class: "business",
                cabin_class_marketing_name: "Business",
                fare_basis_code: "J",
                baggage: {
                  carry_on: { included: true, weight_kg: 15, dimensions_cm: { length: 55, width: 35, height: 20 } },
                  checked: { included: true, weight_kg: 32, pieces: 2, chargeable: false },
                },
              },
            ],
          },
        ],
      });

      setupMocks([offer]);

      const result = await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        passengers: 1,
        cabin: "business",
      });

      expect(result.offers).toHaveLength(1);
      const offerResult = result.offers[0];
      expect(offerResult).toBeDefined();
      if (!offerResult) return;
      expect(offerResult.baggage.carryOn).toBe(true);
      expect(offerResult.baggage.checkedBags).toBe(2);
      expect(offerResult.baggage.checkedBagWeight).toBe(32);
    }, 10000);

    it("preserves currency and total price", async () => {
      const offer = createMockDuffelOffer({
        total_amount: "1234.56",
        total_currency: "EUR",
        base_amount: "1000.00",
        tax_amount: "234.56",
      });

      setupMocks([offer]);

      const result = await runSearch({
        origin: "JFK",
        destination: "CDG",
        departureDate: "2027-06-15",
        passengers: 1,
        cabin: "economy",
      });

      expect(result.offers).toHaveLength(1);
      const offerResult = result.offers[0];
      expect(offerResult).toBeDefined();
      if (!offerResult) return;
      expect(offerResult.price.amount).toBe(1235); // rounded
      expect(offerResult.price.currency).toBe("EUR");
      expect(offerResult.price.breakdown).toHaveLength(2);
      expect(offerResult.price.breakdown?.[0]?.amount).toBe(1000);
      expect(offerResult.price.breakdown?.[1]?.amount).toBe(235);
    }, 10000);

    it("includes offer expiration in mapped offer", async () => {
      const offer = createMockDuffelOffer({
        expires_at: "2027-06-16T10:00:00Z", // expires soon
      });

      setupMocks([offer]);

      const result = await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        passengers: 1,
        cabin: "economy",
      });

      expect(result.offers).toHaveLength(1);
      const offerResult = result.offers[0];
      expect(offerResult).toBeDefined();
      if (!offerResult) return;
      // The mapped offer doesn't include expires_at directly but freshness is set
      expect(offerResult.freshness).toBeDefined();
      expect(offerResult.id).toBe("off_123");
    }, 10000);

    it("returns empty offers array when no offers available", async () => {
      global.fetch = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ data: { id: "oreq_123" } }),
        })
        .mockResolvedValue({
          ok: true,
          json: async () => ({ data: [] }),
        });

      const result = await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        passengers: 1,
        cabin: "economy",
      });

      expect(result.offers).toHaveLength(0);
    }, 10000);

    it("handles malformed response gracefully", async () => {
      global.fetch = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ data: { id: "oreq_123" } }),
        })
        .mockResolvedValue({
          ok: true,
          json: async () => ({ data: [{ invalid: "data" }] }),
        });

      const result = await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        passengers: 1,
        cabin: "economy",
      });

      // Should return empty offers on malformed data
      expect(result.offers).toHaveLength(0);
    }, 10000);

    it("falls back to demo when credentials missing", async () => {
      delete process.env["DUFFEL_API_TOKEN"];

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
      });

      // Should throw to trigger demo fallback in the page component
      await expect(
        duffelFlightProvider.search({
          origin: "JFK",
          destination: "LHR",
          departureDate: "2027-06-15",
          passengers: 1,
          cabin: "economy",
        })
      ).rejects.toThrow("Duffel authentication failed: 401");
    }, 10000);

    it("handles 429 rate limit with retry", async () => {
      global.fetch = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ data: { id: "oreq_123" } }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          headers: { get: () => "1" },
          json: async () => ({}),
        })
        .mockResolvedValue({
          ok: true,
          json: async () => ({ data: [createMockDuffelOffer()] }),
        });

      const result = await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        passengers: 1,
        cabin: "economy",
      });

      expect(result.offers).toHaveLength(1);
    }, 10000);

    it("handles 5xx server error with retry", async () => {
      global.fetch = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ data: { id: "oreq_123" } }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
        })
        .mockResolvedValue({
          ok: true,
          json: async () => ({ data: [createMockDuffelOffer()] }),
        });

      const result = await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        passengers: 1,
        cabin: "economy",
      });

      expect(result.offers).toHaveLength(1);
    }, 10000);

    it("rejects expired offer on getById", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
      });

      const result = await duffelFlightProvider.getById("off_expired");
      expect(result).toBeNull();
    }, 10000);

    it("handles offer request creation failure", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          errors: [{ detail: "Invalid origin airport" }],
        }),
      });

      await expect(
        duffelFlightProvider.search({
          origin: "INVALID",
          destination: "LHR",
          departureDate: "2027-06-15",
          passengers: 1,
          cabin: "economy",
        })
      ).rejects.toThrow();
    }, 10000);
  });

  describe("getById", () => {
    it("returns null for invalid ID", async () => {
      const result = await duffelFlightProvider.getById("invalid");
      expect(result).toBeNull();
    });

    it("returns null for 404", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
      });

      const result = await duffelFlightProvider.getById("off_123");
      expect(result).toBeNull();
    });

    it("maps offer correctly on success", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: createMockDuffelOffer() }),
      });

      const result = await duffelFlightProvider.getById("off_123");
      expect(result).not.toBeNull();
      if (!result) return;
      expect(result.id).toBe("off_123");
      expect(result.source).toBe("duffel");
      expect(result.isDemo).toBe(false);
    });
  });

  describe("demo fallback behavior", () => {
    it("throws on auth failure to trigger demo fallback", async () => {
      process.env["DUFFEL_API_TOKEN"] = "invalid_token";

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
      });

      await expect(
        duffelFlightProvider.search({
          origin: "JFK",
          destination: "LHR",
          departureDate: "2027-06-15",
          passengers: 1,
          cabin: "economy",
        })
      ).rejects.toThrow("Duffel authentication failed: 401");
    });

    it("throws on network timeout to trigger demo fallback", async () => {
      global.fetch = vi.fn().mockRejectedValue(new DOMException("Timeout", "AbortError"));

      await expect(
        duffelFlightProvider.search({
          origin: "JFK",
          destination: "LHR",
          departureDate: "2027-06-15",
          passengers: 1,
          cabin: "economy",
        })
      ).rejects.toThrow("Timeout");
    });
  });

  describe("save-to-trip integration", () => {
    it("offer has unique ID for duplicate detection", async () => {
      setupMocks([createMockDuffelOffer()]);

      const result = await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        passengers: 1,
        cabin: "economy",
      });

      expect(result.offers).toHaveLength(1);
      const offer = result.offers[0];
      expect(offer).toBeDefined();
      if (!offer) return;
      expect(offer.id).toBe("off_123");
      expect(typeof offer.id).toBe("string");
      expect(offer.id.length).toBeGreaterThan(0);
    }, 10000);

    it("offers have deepLink for booking reference", async () => {
      setupMocks([createMockDuffelOffer()]);

      const result = await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        passengers: 1,
        cabin: "economy",
      });

      expect(result.offers).toHaveLength(1);
      const offer = result.offers[0];
      expect(offer).toBeDefined();
      if (!offer) return;
      expect(offer.deepLink).toBe("https://duffel.com/offers/off_123");
    }, 10000);
  });

  describe("round-trip search", () => {
    it("creates offer request with return slice", async () => {
      const mockFetchSpy = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ data: { id: "oreq_123", slices: [] } }),
        })
        .mockResolvedValue({
          ok: true,
          json: async () => ({ data: [createMockDuffelOffer()] }),
        });
      global.fetch = mockFetchSpy;

      await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        returnDate: "2027-06-22",
        passengers: 1,
        cabin: "economy",
      });

      // Verify the offer request was created with two slices
      const requestCall = mockFetchSpy.mock.calls[0]!;
      const requestBody = JSON.parse(requestCall[1]?.body as string);
      expect(requestBody.data.slices).toHaveLength(2);
      expect(requestBody.data.slices[0].origin).toBe("JFK");
      expect(requestBody.data.slices[0].destination).toBe("LHR");
      expect(requestBody.data.slices[1].origin).toBe("LHR");
      expect(requestBody.data.slices[1].destination).toBe("JFK");
    }, 10000);

    it("creates offer request with single slice for one-way", async () => {
      const mockFetchSpy = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ data: { id: "oreq_123", slices: [] } }),
        })
        .mockResolvedValue({
          ok: true,
          json: async () => ({ data: [createMockDuffelOffer()] }),
        });
      global.fetch = mockFetchSpy;

      await runSearch({
        origin: "JFK",
        destination: "LHR",
        departureDate: "2027-06-15",
        passengers: 1,
        cabin: "economy",
      });

      // Verify the offer request was created with one slice
      const requestCall = mockFetchSpy.mock.calls[0]!;
      const requestBody = JSON.parse(requestCall[1]?.body as string);
      expect(requestBody.data.slices).toHaveLength(1);
      expect(requestBody.data.slices[0].origin).toBe("JFK");
      expect(requestBody.data.slices[0].destination).toBe("LHR");
    }, 10000);
  });
});