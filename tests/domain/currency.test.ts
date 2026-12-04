import { describe, expect, it } from "vitest";
import {
  CurrencyConvertParamsSchema,
  CurrencyConvertResultSchema,
  CurrencyRateSchema,
} from "@/lib/domain/currency";

describe("Currency Domain Types", () => {
  describe("CurrencyRateSchema", () => {
    it("validates a correct currency rate", () => {
      const rate = {
        base: "USD",
        target: "EUR",
        rate: 0.92,
        inverseRate: 1.0869,
        timestamp: "2026-01-15T12:00:00Z",
        provider: "demo" as const,
        isDemo: true,
      };

      const result = CurrencyRateSchema.safeParse(rate);
      expect(result.success).toBe(true);
    });

    it("rejects invalid currency codes", () => {
      const rate = {
        base: "USDD",
        target: "EUR",
        rate: 0.92,
        inverseRate: 1.0869,
        timestamp: "2026-01-15T12:00:00Z",
        provider: "demo" as const,
        isDemo: true,
      };

      const result = CurrencyRateSchema.safeParse(rate);
      expect(result.success).toBe(false);
    });
  });

  describe("CurrencyConvertParamsSchema", () => {
    it("validates correct conversion params", () => {
      const params = {
        from: "USD",
        to: "EUR",
        amount: 100,
      };

      const result = CurrencyConvertParamsSchema.safeParse(params);
      expect(result.success).toBe(true);
    });

    it("rejects negative amount", () => {
      const params = {
        from: "USD",
        to: "EUR",
        amount: -50,
      };

      const result = CurrencyConvertParamsSchema.safeParse(params);
      expect(result.success).toBe(false);
    });

    it("rejects zero amount", () => {
      const params = {
        from: "USD",
        to: "EUR",
        amount: 0,
      };

      const result = CurrencyConvertParamsSchema.safeParse(params);
      expect(result.success).toBe(false);
    });
  });

  describe("CurrencyConvertResultSchema", () => {
    it("validates a complete conversion result", () => {
      const result = {
        from: "USD",
        to: "EUR",
        amount: 100,
        converted: 92,
        rate: 0.92,
        timestamp: "2026-01-15T12:00:00Z",
        provider: "frankfurter" as const,
        isDemo: false,
      };

      const parsed = CurrencyConvertResultSchema.safeParse(result);
      expect(parsed.success).toBe(true);
    });
  });
});