import type { StayProperty, StayRoom, StaySearchParams, StaySearchResult } from "@/lib/domain/stay";

const PROPERTY_IMAGES = [
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80",
  "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&q=80",
  "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=1200&q=80",
  "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=1200&q=80",
  "https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?w=1200&q=80",
  "https://images.unsplash.com/photo-1564501049412-61c2a3083791?w=1200&q=80",
  "https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=1200&q=80",
  "https://images.unsplash.com/photo-1584132915606-1c8ac6c0e6c5?w=1200&q=80",
];

const ROOM_IMAGES = [
  "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800&q=80",
  "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800&q=80",
  "https://images.unsplash.com/photo-1595576508898-0ad5c879a061?w=800&q=80",
  "https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=800&q=80",
];

const AMENITIES_POOL = [
  "wifi",
  "pool",
  "gym",
  "spa",
  "restaurant",
  "bar",
  "parking",
  "air-conditioning",
  "room-service",
  "laundry",
  "breakfast",
  "balcony",
  "kitchen",
  "washer",
  "dryer",
  "elevator",
  "front-desk-24h",
  "safe",
  "business-center",
  "pet-friendly",
  "airport-shuttle",
];

const DESTINATIONS = [
  { city: "Paris", country: "France", lat: 48.8566, lng: 2.3522, timezone: "Europe/Paris" },
  { city: "London", country: "United Kingdom", lat: 51.5074, lng: -0.1278, timezone: "Europe/London" },
  { city: "Tokyo", country: "Japan", lat: 35.6762, lng: 139.6503, timezone: "Asia/Tokyo" },
  { city: "New York", country: "USA", lat: 40.7128, lng: -74.0060, timezone: "America/New_York" },
  { city: "Barcelona", country: "Spain", lat: 41.3851, lng: 2.1734, timezone: "Europe/Madrid" },
  { city: "Rome", country: "Italy", lat: 41.9028, lng: 12.4964, timezone: "Europe/Rome" },
  { city: "Amsterdam", country: "Netherlands", lat: 52.3676, lng: 4.9041, timezone: "Europe/Amsterdam" },
  { city: "Berlin", country: "Germany", lat: 52.5200, lng: 13.4050, timezone: "Europe/Berlin" },
  { city: "Lisbon", country: "Portugal", lat: 38.7223, lng: -9.1393, timezone: "Europe/Lisbon" },
  { city: "Copenhagen", country: "Denmark", lat: 55.6761, lng: 12.5683, timezone: "Europe/Copenhagen" },
];

const PROPERTY_TYPES: StayProperty["type"][] = ["hotel", "boutique", "apartment", "resort", "hostel", "villa"];

const NAME_PREFIXES = ["Grand", "Hotel", "The", "Casa", "Villa", "Palais", "Residence", "Park", "Central", "Royal"];
const NAME_SUFFIXES = ["Plaza", "Gardens", "Towers", "Court", "Place", "Square", "Hotel", "Resort", "Suites", "Residence"];

function randomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)] as T;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateRooms(basePrice: number, currency: string, nights: number): StayRoom[] {
  const roomTypes = [
    { name: "Standard Room", capacity: 2, multiplier: 1 },
    { name: "Deluxe Room", capacity: 2, multiplier: 1.4 },
    { name: "Junior Suite", capacity: 3, multiplier: 2 },
    { name: "Executive Suite", capacity: 4, multiplier: 3 },
    { name: "Presidential Suite", capacity: 4, multiplier: 5 },
  ];

  return roomTypes.slice(0, randomInt(3, 5)).map((rt, i) => {
    const pricePerNight = Math.round(basePrice * rt.multiplier);
    return {
      id: `room-${Date.now()}-${i}`,
      name: rt.name,
      description: `Spacious ${rt.name.toLowerCase()} with modern amenities`,
      capacity: rt.capacity,
      pricePerNight: { amount: pricePerNight, currency },
      totalPrice: { amount: pricePerNight * nights, currency },
      amenities: AMENITIES_POOL.sort(() => 0.5 - Math.random()).slice(0, randomInt(4, 8)),
      images: ROOM_IMAGES.sort(() => 0.5 - Math.random()).slice(0, 3),
      cancellationPolicy: randomElement(["Free cancellation until 24h before check-in", "Non-refundable", "Free cancellation until 48h before check-in"]),
      isRefundable: Math.random() > 0.3,
    };
  });
}

function generateProperty(destination: (typeof DESTINATIONS)[0], params: StaySearchParams, index: number): StayProperty {
  const nights = Math.ceil((new Date(params.checkOut).getTime() - new Date(params.checkIn).getTime()) / 86400000);
  const basePrice = randomInt(80, 400);
  const rating = Math.round((3.5 + Math.random() * 1.5) * 10) / 10;
  const type = randomElement(PROPERTY_TYPES);

  return {
    id: `prop-${destination.city.toLowerCase()}-${index}`,
    name: `${randomElement(NAME_PREFIXES)} ${randomElement(NAME_SUFFIXES)}`,
    type,
    rating,
    reviewCount: randomInt(50, 2000),
    location: {
      address: `${randomInt(1, 200)} ${randomElement(["Rue", "Calle", "Via", "Strasse", "Street", "Avenue", "Boulevard"])} ${randomElement(["Central", "Main", "Royal", "Park", "Garden"])}`,
      city: destination.city,
      country: destination.country,
      coordinates: {
        lat: destination.lat + (Math.random() - 0.5) * 0.1,
        lng: destination.lng + (Math.random() - 0.5) * 0.1,
      },
      neighborhood: randomElement(["City Center", "Old Town", "Business District", "Riverside", "Arts District", "Shopping District"]),
      distanceToCenter: `${(Math.random() * 3).toFixed(1)} km`,
    },
    images: PROPERTY_IMAGES.sort(() => 0.5 - Math.random()).slice(0, 6),
    amenities: AMENITIES_POOL.sort(() => 0.5 - Math.random()).slice(0, randomInt(8, 15)),
    rooms: generateRooms(basePrice, "USD", nights),
    checkIn: "15:00",
    checkOut: "11:00",
    policies: [
      "No smoking in rooms",
      "Pets allowed on request",
      "Check-in after 15:00",
    ],
    deepLink: `https://example.com/hotels/${destination.city.toLowerCase()}/${index}`,
    freshness: new Date().toISOString(),
    source: "demo",
    isDemo: true,
  };
}

export const demoStayProvider = {
  async search(params: StaySearchParams): Promise<StaySearchResult> {
    await new Promise((resolve) => setTimeout(resolve, 500 + Math.random() * 500));

    const destination = DESTINATIONS.find(
      (d) => d.city.toLowerCase() === params.destination.toLowerCase()
    ) || DESTINATIONS[0]!;

    const properties = Array.from({ length: 10 }, (_, i) => generateProperty(destination, params, i));

    // Apply filters
    let filtered = properties;

    if (params.minPrice) {
      filtered = filtered.filter((p) => p.rooms.some((r) => r.pricePerNight.amount >= params.minPrice!));
    }
    if (params.maxPrice) {
      filtered = filtered.filter((p) => p.rooms.some((r) => r.pricePerNight.amount <= params.maxPrice!));
    }
    if (params.propertyTypes?.length) {
      filtered = filtered.filter((p) => params.propertyTypes?.includes(p.type));
    }
    if (params.amenities?.length) {
      filtered = filtered.filter((p) => params.amenities?.every((a) => p.amenities.includes(a)));
    }
    if (params.minRating) {
      filtered = filtered.filter((p) => (p.rating || 0) >= params.minRating!);
    }

    // Sort by price (cheapest room)
    filtered.sort((a, b) => {
      const aMin = Math.min(...a.rooms.map((r) => r.pricePerNight.amount));
      const bMin = Math.min(...b.rooms.map((r) => r.pricePerNight.amount));
      return aMin - bMin;
    });

    return {
      properties: filtered,
      searchId: `search-${Date.now()}`,
      searchedAt: new Date().toISOString(),
      params,
    };
  },

  async getById(_id: string): Promise<StayProperty | null> {
    return null;
  },
};

export const DEMO_DESTINATIONS = DESTINATIONS.map((d) => ({
  city: d.city,
  country: d.country,
  label: `${d.city}, ${d.country}`,
}));