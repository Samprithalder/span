import { FlightProvider } from "@/lib/domain/flight";
import { StayProvider } from "@/lib/domain/stay";
import { CurrencyProvider } from "@/lib/domain/currency";
import { ResearchProvider } from "@/lib/domain/research";
import { GeocodeProvider } from "@/lib/domain/geocode";

import { demoFlightProvider } from "@/lib/demo/flights";
import { demoStayProvider } from "@/lib/demo/stays";
import { getCurrencyProvider as getDemoCurrencyProvider } from "@/lib/demo/currency";
import { getResearchProvider as getDemoResearchProvider } from "@/lib/demo/research";
import { getGeocodeProvider as getDemoGeocodeProvider } from "@/lib/demo/geocode";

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
        // TODO: Implement Duffel provider
        flightProviderInstance = demoFlightProvider;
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
    currencyProviderInstance = getDemoCurrencyProvider();
  }
  return currencyProviderInstance;
}

export function getResearchProvider(): ResearchProvider {
  if (!researchProviderInstance) {
    researchProviderInstance = getDemoResearchProvider();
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