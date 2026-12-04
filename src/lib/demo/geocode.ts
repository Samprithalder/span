import { GeocodeSearchResult, GeocodeSearchParams, GeocodeResult, GeocodeProvider } from "@/lib/domain/geocode";

const DEMO_LOCATIONS: GeocodeResult[] = [
  {
    id: "geo-paris",
    name: "Paris",
    type: "city",
    country: "France",
    countryCode: "FR",
    region: "Île-de-France",
    coordinates: { lat: 48.8566, lng: 2.3522 },
    timezone: "Europe/Paris",
    aliases: ["Paris, France", "City of Light"],
    relevance: 1.0,
  },
  {
    id: "geo-cdg",
    name: "Charles de Gaulle Airport",
    type: "airport",
    country: "France",
    countryCode: "FR",
    region: "Île-de-France",
    coordinates: { lat: 49.0097, lng: 2.5479 },
    timezone: "Europe/Paris",
    iataCode: "CDG",
    aliases: ["CDG", "Paris CDG", "Roissy"],
    relevance: 0.95,
  },
  {
    id: "geo-ory",
    name: "Orly Airport",
    type: "airport",
    country: "France",
    countryCode: "FR",
    region: "Île-de-France",
    coordinates: { lat: 48.7233, lng: 2.3794 },
    timezone: "Europe/Paris",
    iataCode: "ORY",
    aliases: ["ORY", "Paris Orly"],
    relevance: 0.9,
  },
  {
    id: "geo-london",
    name: "London",
    type: "city",
    country: "United Kingdom",
    countryCode: "GB",
    region: "England",
    coordinates: { lat: 51.5074, lng: -0.1278 },
    timezone: "Europe/London",
    aliases: ["London, UK", "London, England"],
    relevance: 1.0,
  },
  {
    id: "geo-lhr",
    name: "Heathrow Airport",
    type: "airport",
    country: "United Kingdom",
    countryCode: "GB",
    region: "England",
    coordinates: { lat: 51.4700, lng: -0.4543 },
    timezone: "Europe/London",
    iataCode: "LHR",
    aliases: ["LHR", "London Heathrow"],
    relevance: 0.95,
  },
  {
    id: "geo-lgw",
    name: "Gatwick Airport",
    type: "airport",
    country: "United Kingdom",
    countryCode: "GB",
    region: "England",
    coordinates: { lat: 51.1537, lng: -0.1821 },
    timezone: "Europe/London",
    iataCode: "LGW",
    aliases: ["LGW", "London Gatwick"],
    relevance: 0.9,
  },
  {
    id: "geo-tokyo",
    name: "Tokyo",
    type: "city",
    country: "Japan",
    countryCode: "JP",
    region: "Kanto",
    coordinates: { lat: 35.6762, lng: 139.6503 },
    timezone: "Asia/Tokyo",
    aliases: ["Tokyo, Japan", "東京"],
    relevance: 1.0,
  },
  {
    id: "geo-hnd",
    name: "Haneda Airport",
    type: "airport",
    country: "Japan",
    countryCode: "JP",
    region: "Kanto",
    coordinates: { lat: 35.5494, lng: 139.7798 },
    timezone: "Asia/Tokyo",
    iataCode: "HND",
    aliases: ["HND", "Tokyo Haneda", "羽田空港"],
    relevance: 0.95,
  },
  {
    id: "geo-nrt",
    name: "Narita Airport",
    type: "airport",
    country: "Japan",
    countryCode: "JP",
    region: "Kanto",
    coordinates: { lat: 35.7720, lng: 140.3929 },
    timezone: "Asia/Tokyo",
    iataCode: "NRT",
    aliases: ["NRT", "Tokyo Narita", "成田空港"],
    relevance: 0.9,
  },
  {
    id: "geo-newyork",
    name: "New York City",
    type: "city",
    country: "USA",
    countryCode: "US",
    region: "New York",
    coordinates: { lat: 40.7128, lng: -74.0060 },
    timezone: "America/New_York",
    aliases: ["NYC", "New York, NY", "New York City"],
    relevance: 1.0,
  },
  {
    id: "geo-jfk",
    name: "John F. Kennedy Airport",
    type: "airport",
    country: "USA",
    countryCode: "US",
    region: "New York",
    coordinates: { lat: 40.6413, lng: -73.7781 },
    timezone: "America/New_York",
    iataCode: "JFK",
    aliases: ["JFK", "New York JFK", "Kennedy Airport"],
    relevance: 0.95,
  },
  {
    id: "geo-lax",
    name: "Los Angeles Intl Airport",
    type: "airport",
    country: "USA",
    countryCode: "US",
    region: "California",
    coordinates: { lat: 33.9416, lng: -118.4085 },
    timezone: "America/Los_Angeles",
    iataCode: "LAX",
    aliases: ["LAX", "Los Angeles Airport"],
    relevance: 0.95,
  },
  {
    id: "geo-barcelona",
    name: "Barcelona",
    type: "city",
    country: "Spain",
    countryCode: "ES",
    region: "Catalonia",
    coordinates: { lat: 41.3851, lng: 2.1734 },
    timezone: "Europe/Madrid",
    aliases: ["Barcelona, Spain", "BCN"],
    relevance: 1.0,
  },
  {
    id: "geo-rome",
    name: "Rome",
    type: "city",
    country: "Italy",
    countryCode: "IT",
    region: "Lazio",
    coordinates: { lat: 41.9028, lng: 12.4964 },
    timezone: "Europe/Rome",
    aliases: ["Rome, Italy", "Roma"],
    relevance: 1.0,
  },
  {
    id: "geo-amsterdam",
    name: "Amsterdam",
    type: "city",
    country: "Netherlands",
    countryCode: "NL",
    region: "North Holland",
    coordinates: { lat: 52.3676, lng: 4.9041 },
    timezone: "Europe/Amsterdam",
    aliases: ["Amsterdam, Netherlands", "AMS"],
    relevance: 1.0,
  },
  {
    id: "geo-berlin",
    name: "Berlin",
    type: "city",
    country: "Germany",
    countryCode: "DE",
    region: "Berlin",
    coordinates: { lat: 52.5200, lng: 13.4050 },
    timezone: "Europe/Berlin",
    aliases: ["Berlin, Germany", "BER"],
    relevance: 1.0,
  },
  {
    id: "geo-lisbon",
    name: "Lisbon",
    type: "city",
    country: "Portugal",
    countryCode: "PT",
    region: "Lisbon",
    coordinates: { lat: 38.7223, lng: -9.1393 },
    timezone: "Europe/Lisbon",
    aliases: ["Lisbon, Portugal", "LIS"],
    relevance: 1.0,
  },
  {
    id: "geo-copenhagen",
    name: "Copenhagen",
    type: "city",
    country: "Denmark",
    countryCode: "DK",
    region: "Capital Region",
    coordinates: { lat: 55.6761, lng: 12.5683 },
    timezone: "Europe/Copenhagen",
    aliases: ["Copenhagen, Denmark", "CPH"],
    relevance: 1.0,
  },
  {
    id: "geo-dubai",
    name: "Dubai",
    type: "city",
    country: "United Arab Emirates",
    countryCode: "AE",
    region: "Dubai",
    coordinates: { lat: 25.2048, lng: 55.2708 },
    timezone: "Asia/Dubai",
    aliases: ["Dubai, UAE", "DXB"],
    relevance: 1.0,
  },
  {
    id: "geo-singapore",
    name: "Singapore",
    type: "city",
    country: "Singapore",
    countryCode: "SG",
    region: "Singapore",
    coordinates: { lat: 1.3521, lng: 103.8198 },
    timezone: "Asia/Singapore",
    aliases: ["Singapore, SG", "SIN"],
    relevance: 1.0,
  },
  {
    id: "geo-sydney",
    name: "Sydney",
    type: "city",
    country: "Australia",
    countryCode: "AU",
    region: "New South Wales",
    coordinates: { lat: -33.8688, lng: 151.2093 },
    timezone: "Australia/Sydney",
    aliases: ["Sydney, Australia", "SYD"],
    relevance: 1.0,
  },
  {
    id: "geo-bangkok",
    name: "Bangkok",
    type: "city",
    country: "Thailand",
    countryCode: "TH",
    region: "Bangkok",
    coordinates: { lat: 13.7563, lng: 100.5018 },
    timezone: "Asia/Bangkok",
    aliases: ["Bangkok, Thailand", "BKK"],
    relevance: 1.0,
  },
];

function simpleMatch(query: string, location: GeocodeResult): number {
  const q = query.toLowerCase();
  let score = 0;

  if (location.name.toLowerCase().includes(q)) score += 10;
  if (location.iataCode?.toLowerCase() === q) score += 15;
  if (location.aliases.some((a) => a.toLowerCase().includes(q))) score += 8;
  if (location.country.toLowerCase().includes(q)) score += 5;
  // name serves as city name for city types
  if (location.type === "city" && location.name.toLowerCase().includes(q)) score += 7;

  return score;
}

export const demoGeocodeProvider: GeocodeProvider = {
  async search(params: GeocodeSearchParams): Promise<GeocodeSearchResult> {
    await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 200));

    let results = DEMO_LOCATIONS.map((loc) => ({
      ...loc,
      relevance: simpleMatch(params.query, loc),
    }));

    // Filter by types
    if (params.types?.length) {
      results = results.filter((r) => params.types!.includes(r.type));
    }

    // Sort by relevance
    results.sort((a, b) => b.relevance - a.relevance);

    // Apply bias if provided (boost nearby)
    if (params.bias) {
      results = results.map((r) => {
        const dist = Math.sqrt(
          Math.pow(r.coordinates.lat - params.bias!.lat, 2) +
          Math.pow(r.coordinates.lng - params.bias!.lng, 2)
        );
        return { ...r, relevance: r.relevance + Math.max(0, 5 - dist * 10) };
      });
      results.sort((a, b) => b.relevance - a.relevance);
    }

    // Limit
    results = results.slice(0, params.limit);

    return {
      results,
      searchId: `search-${Date.now()}`,
      searchedAt: new Date().toISOString(),
      params,
    };
  },

  async reverseGeocode(lat: number, lng: number): Promise<GeocodeResult | null> {
    await new Promise((resolve) => setTimeout(resolve, 100));

    let closest: GeocodeResult | null = null;
    let minDist = Infinity;

    for (const loc of DEMO_LOCATIONS) {
      const dist = Math.sqrt(
        Math.pow(loc.coordinates.lat - lat, 2) +
        Math.pow(loc.coordinates.lng - lng, 2)
      );
      if (dist < minDist) {
        minDist = dist;
        closest = loc;
      }
    }

    return closest ? { ...closest, relevance: Math.max(0, 1 - minDist) } : null;
  },

  async getById(id: string): Promise<GeocodeResult | null> {
    const found = DEMO_LOCATIONS.find((l) => l.id === id);
    return found || null;
  },
};

export function getGeocodeProvider(): GeocodeProvider {
  return demoGeocodeProvider;
}