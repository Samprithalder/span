import { getCurrencyProvider as getDemoCurrencyProvider } from "@/lib/demo/currency";
import { demoFlightProvider } from "@/lib/demo/flights";
import { getGeocodeProvider as getDemoGeocodeProvider } from "@/lib/demo/geocode";
import { getResearchProvider as getDemoResearchProvider } from "@/lib/demo/research";
import { demoStayProvider } from "@/lib/demo/stays";
import type { CurrencyProvider } from "@/lib/domain/currency";
import type { FlightProvider } from "@/lib/domain/flight";
import type { GeocodeProvider } from "@/lib/domain/geocode";
import type { ResearchProvider } from "@/lib/domain/research";
import type { StayProvider } from "@/lib/domain/stay";
import { amadeusStayProvider } from "@/lib/providers/amadeus";
import { duffelFlightProvider } from "@/lib/providers/duffel";
import { frankfurterProvider } from "@/lib/providers/frankfurter";
import { serpapiResearchProvider } from "@/lib/providers/serpapi";

let flightProviderInstance: FlightProvider | null = null;
let stayProviderInstance: StayProvider | null = null;
let currencyProviderInstance: CurrencyProvider | null = null;
let researchProviderInstance: ResearchProvider | null = null;
let geocodeProviderInstance: GeocodeProvider | null = null;

function getEnv(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

export function getFlightProvider(): FlightProvider {
  if (!flightProviderInstance) {
    const provider = getEnv("FLIGHT_PROVIDER", "demo");
    switch (provider) {
      case "duffel":
        flightProviderInstance = duffelFlightProvider;
        break;
      case "amadeus":
        // TODO: Implement Amadeus provider
        flightProviderInstance = demoFlightProvider;
        break;
      default:
        flightProviderInstance = demoFlightProvider;
    }
  }
  return flightProviderInstance;
}

export function getStayProvider(): StayProvider {
  if (!stayProviderInstance) {
    const provider = getEnv("STAY_PROVIDER", "demo");
    switch (provider) {
      case "amadeus":
        stayProviderInstance = amadeusStayProvider;
        break;
      case "booking":
        // TODO: Implement Booking.com provider
        stayProviderInstance = demoStayProvider;
        break;
      case "expedia":
        // TODO: Implement Expedia provider
        stayProviderInstance = demoStayProvider;
        break;
      default:
        stayProviderInstance = demoStayProvider;
    }
  }
  return stayProviderInstance;
}

export function getCurrencyProvider(): CurrencyProvider {
  if (!currencyProviderInstance) {
    const provider = getEnv("CURRENCY_PROVIDER", "demo");
    switch (provider) {
      case "frankfurter":
        currencyProviderInstance = frankfurterProvider;
        break;
      default:
        currencyProviderInstance = getDemoCurrencyProvider();
    }
  }
  return currencyProviderInstance;
}

export function getResearchProvider(): ResearchProvider {
  if (!researchProviderInstance) {
    const provider = getEnv("RESEARCH_PROVIDER", "demo");
    switch (provider) {
      case "serpapi":
        researchProviderInstance = serpapiResearchProvider;
        break;
      case "brave":
        // TODO: Implement Brave Search provider
        researchProviderInstance = getDemoResearchProvider();
        break;
      default:
        researchProviderInstance = getDemoResearchProvider();
    }
  }
  return researchProviderInstance;
}

export function getGeocodeProvider(): GeocodeProvider {
  if (!geocodeProviderInstance) {
    geocodeProviderInstance = getDemoGeocodeProvider();
  }
  return geocodeProviderInstance;
}

// Reset instances (useful for testing)
export function resetProviders(): void {
  flightProviderInstance = null;
  stayProviderInstance = null;
  currencyProviderInstance = null;
  researchProviderInstance = null;
  geocodeProviderInstance = null;
}