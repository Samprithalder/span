import { describe, it, expect } from "vitest";
import {
  FlightSearchParamsSchema,
  FlightOfferSchema,
  FlightSegmentSchema,
} from "@/lib/domain/flight";

describe("Flight Domain Types", () => {
  describe("FlightSegmentSchema", () => {
    it("validates a correct flight segment", () => {
      const segment = {
        id: "seg-1",
        carrier: "BA",
        carrierName: "British Airways",
        flightNumber: "BA123",
        departure: {
          airport: "JFK",
          airportName: "John F. Kennedy",
          city: "New York",
          terminal: "8",
          time: "2026-01-15T10:00:00Z",
          timezone: "America/New_York",
        },
        arrival: {
          airport: "LHR",
          airportName: "Heathrow",
          city: "London",
          terminal: "5",
          time: "2026-01-15T22:00:00Z",
          timezone: "Europe/London",
        },
        duration: 420,
        aircraft: "B777",
        cabin: "economy" as const,
      };

      const result = FlightSegmentSchema.safeParse(segment);
      expect(result.success).toBe(true);
    });

    it("rejects invalid cabin class", () => {
      const segment = {
        id: "seg-1",
        carrier: "BA",
        carrierName: "British Airways",
        flightNumber: "BA123",
        departure: {
          airport: "JFK",
          airportName: "John F. Kennedy",
          city: "New York",
          terminal: "8",
          time: "2026-01-15T10:00:00Z",
          timezone: "America/New_York",
        },
        arrival: {
          airport: "LHR",
          airportName: "Heathrow",
          city: "London",
          terminal: "5",
          time: "2026-01-15T22:00:00Z",
          timezone: "Europe/London",
        },
        duration: 420,
        cabin: "invalid" as any,
      };

      const result = FlightSegmentSchema.safeParse(segment);
      expect(result.success).toBe(false);
    });
  });

  describe("FlightSearchParamsSchema", () => {
    it("validates correct search params", () => {
      const params = {
        origin: "JFK",
        destination: "LHR",
        departureDate: "2026-01-15",
        returnDate: "2026-01-22",
        passengers: 2,
        cabin: "business" as const,
      };

      const result = FlightSearchParamsSchema.safeParse(params);
      expect(result.success).toBe(true);
    });

    it("rejects invalid date format", () => {
      const params = {
        origin: "JFK",
        destination: "LHR",
        departureDate: "15-01-2026",
        passengers: 1,
        cabin: "economy" as const,
      };

      const result = FlightSearchParamsSchema.safeParse(params);
      expect(result.success).toBe(false);
    });

    it("rejects passengers out of range", () => {
      const params = {
        origin: "JFK",
        destination: "LHR",
        departureDate: "2026-01-15",
        passengers: 10,
        cabin: "economy" as const,
      };

      const result = FlightSearchParamsSchema.safeParse(params);
      expect(result.success).toBe(false);
    });
  });

  describe("FlightOfferSchema", () => {
    it("validates a complete flight offer", () => {
      const offer = {
        id: "offer-1",
        segments: [
          {
            id: "seg-1",
            carrier: "BA",
            carrierName: "British Airways",
            flightNumber: "BA123",
            departure: {
              airport: "JFK",
              airportName: "John F. Kennedy",
              city: "New York",
              terminal: "8",
              time: "2026-01-15T10:00:00Z",
              timezone: "America/New_York",
            },
            arrival: {
              airport: "LHR",
              airportName: "Heathrow",
              city: "London",
              terminal: "5",
              time: "2026-01-15T22:00:00Z",
              timezone: "Europe/London",
            },
            duration: 420,
            cabin: "economy" as const,
          },
        ],
        price: {
          amount: 500,
          currency: "USD",
        },
        baggage: {
          carryOn: true,
          checkedBags: 1,
          checkedBagWeight: 23,
        },
        totalDuration: 420,
        stops: 0,
        deepLink: "https://example.com/flight/1",
        freshness: new Date().toISOString(),
        source: "demo" as const,
        isDemo: true,
      };

      const result = FlightOfferSchema.safeParse(offer);
      expect(result.success).toBe(true);
    });
  });
});