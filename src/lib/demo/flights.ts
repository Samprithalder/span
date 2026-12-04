import type { FlightOffer, FlightSearchParams, FlightSearchResult, FlightSegment } from "@/lib/domain/flight";

const CARRIERS = [
  { code: "BA", name: "British Airways" },
  { code: "LH", name: "Lufthansa" },
  { code: "AF", name: "Air France" },
  { code: "KL", name: "KLM" },
  { code: "IB", name: "Iberia" },
  { code: "AZ", name: "ITA Airways" },
  { code: "LO", name: "LOT Polish Airlines" },
  { code: "SK", name: "SAS" },
  { code: "AY", name: "Finnair" },
  { code: "TP", name: "TAP Air Portugal" },
];

const AIRPORTS: Record<string, { code: string; name: string; city: string; timezone: string }> = {
  LHR: { code: "LHR", name: "Heathrow", city: "London", timezone: "Europe/London" },
  CDG: { code: "CDG", name: "Charles de Gaulle", city: "Paris", timezone: "Europe/Paris" },
  FRA: { code: "FRA", name: "Frankfurt", city: "Frankfurt", timezone: "Europe/Berlin" },
  AMS: { code: "AMS", name: "Schiphol", city: "Amsterdam", timezone: "Europe/Amsterdam" },
  MAD: { code: "MAD", name: "Barajas", city: "Madrid", timezone: "Europe/Madrid" },
  FCO: { code: "FCO", name: "Fiumicino", city: "Rome", timezone: "Europe/Rome" },
  WAW: { code: "WAW", name: "Chopin", city: "Warsaw", timezone: "Europe/Warsaw" },
  CPH: { code: "CPH", name: "Kastrup", city: "Copenhagen", timezone: "Europe/Copenhagen" },
  HEL: { code: "HEL", name: "Helsinki-Vantaa", city: "Helsinki", timezone: "Europe/Helsinki" },
  LIS: { code: "LIS", name: "Portela", city: "Lisbon", timezone: "Europe/Lisbon" },
  JFK: { code: "JFK", name: "John F. Kennedy", city: "New York", timezone: "America/New_York" },
  LAX: { code: "LAX", name: "Los Angeles Intl", city: "Los Angeles", timezone: "America/Los_Angeles" },
  SFO: { code: "SFO", name: "San Francisco Intl", city: "San Francisco", timezone: "America/Los_Angeles" },
  ORD: { code: "ORD", name: "O'Hare", city: "Chicago", timezone: "America/Chicago" },
  MIA: { code: "MIA", name: "Miami Intl", city: "Miami", timezone: "America/New_York" },
  DXB: { code: "DXB", name: "Dubai Intl", city: "Dubai", timezone: "Asia/Dubai" },
  SIN: { code: "SIN", name: "Changi", city: "Singapore", timezone: "Asia/Singapore" },
  HND: { code: "HND", name: "Haneda", city: "Tokyo", timezone: "Asia/Tokyo" },
  SYD: { code: "SYD", name: "Kingsford Smith", city: "Sydney", timezone: "Australia/Sydney" },
  BKK: { code: "BKK", name: "Suvarnabhumi", city: "Bangkok", timezone: "Asia/Bangkok" },
};

function randomCarrier() {
  return CARRIERS[Math.floor(Math.random() * CARRIERS.length)]!;
}

function _randomAirport(exclude?: string) {
  const codes = Object.keys(AIRPORTS).filter((c) => c !== exclude);
  const code = codes[Math.floor(Math.random() * codes.length)];
  const fallbackKey = Object.keys(AIRPORTS)[0] ?? "JFK";
  return AIRPORTS[code ?? fallbackKey]!;
}

function generateSegment(departure: Date, origin: string, destination: string, cabin: FlightSearchParams["cabin"]): FlightSegment {
  const carrier = randomCarrier();
  const flightNum = `${carrier.code}${Math.floor(Math.random() * 9000) + 1000}`;
  const duration = Math.floor(Math.random() * 480) + 60; // 1-9 hours
  const arrival = new Date(departure.getTime() + duration * 60000);

  return {
    id: `seg-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    carrier: carrier.code,
    carrierName: carrier.name,
    flightNumber: flightNum,
    departure: {
      airport: origin,
      airportName: AIRPORTS[origin]?.name || origin,
      city: AIRPORTS[origin]?.city || origin,
      terminal: String(Math.floor(Math.random() * 5) + 1),
      time: departure.toISOString(),
      timezone: AIRPORTS[origin]?.timezone || "UTC",
    },
    arrival: {
      airport: destination,
      airportName: AIRPORTS[destination]?.name || destination,
      city: AIRPORTS[destination]?.city || destination,
      terminal: String(Math.floor(Math.random() * 5) + 1),
      time: arrival.toISOString(),
      timezone: AIRPORTS[destination]?.timezone || "UTC",
    },
    duration,
    aircraft: ["A320", "A321", "A330", "A350", "B737", "B777", "B787"][Math.floor(Math.random() * 7)],
    cabin,
  };
}

function generateOffer(params: FlightSearchParams, index: number): FlightOffer {
  const basePrice = 200 + Math.random() * 800;
  const cabinMultiplier = { economy: 1, premium: 1.8, business: 3.5, first: 6 }[params.cabin];
  const price = Math.round(basePrice * cabinMultiplier);

  const departureDate = new Date(`${params.departureDate}T${String(Math.floor(Math.random() * 12) + 6).padStart(2, "0")}:${String(Math.floor(Math.random() * 60)).padStart(2, "0")}:00`);
  const _isReturn = !!params.returnDate;

  const segments: FlightSegment[] = [];
  let currentTime = departureDate;
  let currentOrigin = params.origin;

  const stops = Math.floor(Math.random() * 2); // 0 or 1 stop
  const airports = Object.keys(AIRPORTS).filter((a) => a !== params.origin && a !== params.destination);

  for (let i = 0; i <= stops; i++) {
    const dest = i === stops ? params.destination : airports[Math.floor(Math.random() * airports.length)]!;
    const segment = generateSegment(currentTime, currentOrigin, dest, params.cabin);
    segments.push(segment);
    currentTime = new Date(segment.arrival.time);
    currentOrigin = dest;
    // Layover
    currentTime = new Date(currentTime.getTime() + (Math.floor(Math.random() * 120) + 60) * 60000);
  }

  const totalDuration = segments.reduce((sum, s) => sum + s.duration, 0) + (stops > 0 ? (stops * 90) : 0);

  return {
    id: `offer-${params.origin}-${params.destination}-${params.departureDate}-${index}`,
    segments,
    price: {
      amount: price,
      currency: "USD",
      breakdown: [
        { type: "Base Fare", amount: Math.round(price * 0.7) },
        { type: "Taxes & Fees", amount: Math.round(price * 0.2) },
        { type: "Carrier Surcharges", amount: Math.round(price * 0.1) },
      ],
    },
    baggage: {
      carryOn: true,
      checkedBags: params.cabin === "economy" ? 0 : params.cabin === "premium" ? 1 : 2,
      checkedBagWeight: 23,
      fees: params.cabin === "economy" ? [{ type: "Checked Bag", amount: 35, currency: "USD" }] : undefined,
    },
    totalDuration,
    stops,
    deepLink: `https://example.com/flights/${params.origin}-${params.destination}/${params.departureDate}`,
    freshness: new Date().toISOString(),
    source: "demo",
    isDemo: true,
  };
}

export const demoFlightProvider = {
  async search(params: FlightSearchParams): Promise<FlightSearchResult> {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 500 + Math.random() * 500));

    const offers = Array.from({ length: 12 }, (_, i) => generateOffer(params, i));

    // Sort by price
    offers.sort((a, b) => a.price.amount - b.price.amount);

    return {
      offers,
      searchId: `search-${Date.now()}`,
      searchedAt: new Date().toISOString(),
      params,
    };
  },

  async getById(_id: string): Promise<FlightOffer | null> {
    // In demo, we can't easily reconstruct, return null
    return null;
  },
};

// Preset routes for quick testing
export const DEMO_ROUTES = [
  { origin: "JFK", destination: "LHR", label: "New York → London" },
  { origin: "LAX", destination: "CDG", label: "Los Angeles → Paris" },
  { origin: "SFO", destination: "FRA", label: "San Francisco → Frankfurt" },
  { origin: "JFK", destination: "DXB", label: "New York → Dubai" },
  { origin: "LHR", destination: "SIN", label: "London → Singapore" },
  { origin: "CDG", destination: "HND", label: "Paris → Tokyo" },
  { origin: "AMS", destination: "SYD", label: "Amsterdam → Sydney" },
  { origin: "MAD", destination: "BKK", label: "Madrid → Bangkok" },
];