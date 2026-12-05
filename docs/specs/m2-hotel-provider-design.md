# M2.6 Hotel Provider Integration Design

## Overview

Integrate a real hotel/accommodation search provider behind the existing `StayProvider` abstraction. The provider should offer property search, room-level pricing, availability, amenities, images, and deep links for booking.

---

## Provider Options Considered

| Provider | Access Model | Sandbox | Coverage | Pricing | Rate Limits | Status |
|----------|--------------|---------|----------|---------|-------------|--------|
| **Amadeus Hotel Search** | Self-Service (requires application) | ✅ Free sandbox | 180,000+ hotels globally | Commission on booking | ~200 req/min (test, varies by account) | **Implemented (Adapter Only)** |
| **LiteAPI** | Self-service signup | ✅ Free sandbox | 2M+ properties | Commission on booking | 100 req/min | Alternative |
| **Booking.com Affiliate** | Application required | ❌ No sandbox | 2.5M+ properties | Commission | N/A | Requires approval |
| **Expedia Affiliate (EAN)** | Application required | ❌ No sandbox | 500K+ properties | Commission | N/A | Requires approval |
| **Hotelbeds** | Partnership required | ✅ Test env | 180K+ hotels | Commission | Contract-based | Enterprise |
| **Sabre** | Enterprise contract | ❌ No self-serve | 400K+ properties | Contract | Contract-based | Enterprise |

### Selected Provider: **Amadeus Hotel Search**

**Why Amadeus?**
- ✅ Free Self-Service sandbox (requires application and approval at https://developers.amadeus.com/self-service)
- ✅ Global coverage (180,000+ hotels via Self-Service)
- ✅ Rich property data: rooms, rates, amenities, images, policies
- ✅ Rate freshness: cached ~15-60 min by Amadeus, explicit cache TTL
- ✅ Cancellation policies per rate
- ✅ Room-level pricing with taxes/fees breakdown
- ✅ Geo-search + hotel list + hotel offers endpoints
- ✅ OAuth 2.0 client credentials (server-only)
- ✅ Well-documented REST API with OpenAPI spec

**Trade-offs:**
- Sandbox data is simulated (not live inventory)
- Self-Service requires application and approval at https://developers.amadeus.com/self-service
- Rate limits vary by account (typically ~200 req/min for test)
- Commission model in production (not pay-per-call)
- **Current Status**: Adapter implemented with mocked tests; **not live-verified** (no valid credentials in CI)

---

## Official Documentation

- **Amadeus Self-Service Portal**: https://developers.amadeus.com/self-service
- **Hotel Search API (Reference Data)**: https://developers.amadeus.com/self-service/category/hotels/api-doc/hotel-search/api-reference
- **Hotel Offers API**: https://developers.amadeus.com/self-service/category/hotels/api-doc/hotel-offers/api-reference
- **Authentication Guide**: https://developers.amadeus.com/self-service/apis-docs/guides/authorization-262
- **Self-Service FAQ**: https://developers.amadeus.com/self-service/faq

---

## Authentication

| Aspect | Details |
|--------|---------|
| **Method** | OAuth 2.0 Client Credentials (RFC 6749) |
| **Token Endpoint** | `https://test.api.amadeus.com/v1/security/oauth2/token` (test) / `https://api.amadeus.com/v1/security/oauth2/token` (production) |
| **Scope** | Server-only; never exposed to client |
| **Credentials** | `AMADEUS_CLIENT_ID`, `AMADEUS_CLIENT_SECRET` (from Self-Service portal) |
| **Token TTL** | ~30 minutes (1800 seconds); cached with 1-min buffer, auto-refreshed |

```env
# Stay search provider
# Options: demo | amadeus | liteapi
STAY_PROVIDER=demo

# Amadeus Hotel Search API
# Get credentials at https://developers.amadeus.com/self-service (requires application & approval)
AMADEUS_CLIENT_ID=
AMADEUS_CLIENT_SECRET=
AMADEUS_BASE_URL=https://test.api.amadeus.com  # test (Self-Service) or production

# Optional cache/timeout config
STAY_SEARCH_TIMEOUT_MS=30000        # 30s total timeout
STAY_MAX_RETRIES=2                  # Max retry attempts
STAY_CACHE_TTL_MS=0                 # No caching of availability (0 = disabled)
```

---

## API Endpoints & Response Shapes

### 1. Hotel List by City (Geo Search)

**Endpoint**: `GET /v1/reference-data/locations/hotels/by-city`

**Request**:
```
GET /v1/reference-data/locations/hotels/by-city?cityCode=PAR&radius=5&radiusUnit=KM
```

**Response**:
```json
{
  "data": [
    {
      "type": "location",
      "hotelId": "PAR123",
      "name": "Hotel Example",
      "address": {
        "lines": ["123 Rue de la Paix"],
        "postalCode": "75001",
        "cityName": "PARIS",
        "countryCode": "FR"
      },
      "geoCode": { "latitude": 48.8566, "longitude": 2.3522 },
      "distance": { "value": 0.5, "unit": "KM" }
    }
  ]
}
```

---

### 2. Hotel Offers (Availability + Pricing)

**Endpoint**: `GET /v3/shopping/hotel-offers`

**Request**:
```
GET /v3/shopping/hotel-offers?hotelIds=PAR123,PAR456&checkInDate=2026-01-15&checkOutDate=2026-01-19&adults=2&roomQuantity=1&currency=USD&bestRateOnly=true
```

**Response**:
```json
{
  "data": [
    {
      "type": "hotel-offers",
      "hotel": {
        "hotelId": "PAR123",
        "name": "Hotel Example",
        "rating": 4,
        "cityCode": "PAR",
        "address": {
          "lines": ["123 Rue de la Paix"],
          "postalCode": "75001",
          "cityName": "PARIS",
          "countryCode": "FR"
        },
        "geoCode": { "latitude": 48.8566, "longitude": 2.3522 },
        "media": [
          { "uri": "https://.../image1.jpg", "category": "EXTERIOR" },
          { "uri": "https://.../image2.jpg", "category": "ROOM" }
        ],
        "amenities": ["WIFI", "POOL", "GYM", "RESTAURANT"],
        "contact": { "phone": "+33123456789", "email": "hotel@example.com" }
      },
      "offers": [
        {
          "id": "OFFER_123",
          "checkInDate": "2026-01-15",
          "checkOutDate": "2026-01-19",
          "rateCode": "RATE_001",
          "rateFamilyEstimated": { "code": "FLEX", "type": "FLEXIBLE" },
          "room": {
            "type": "DX1",
            "typeEstimated": { "category": "DELUXE", "beds": 1, "bedType": "KING" },
            "description": { "text": "Deluxe King Room", "lang": "EN" }
          },
          "guests": { "adults": 2 },
          "price": {
            "currency": "USD",
            "base": "400.00",
            "taxes": [
              { "code": "TAX", "amount": "40.00" },
              { "code": "FEE", "amount": "10.00" }
            ],
            "total": "450.00",
            "variations": {
              "average": { "base": "100.00" },
              "changes": [
                { "startDate": "2026-01-15", "endDate": "2026-01-19", "base": "100.00" }
              ]
            }
          },
          "policies": {
            "cancellation": {
              "description": { "text": "Free cancellation until Jan 14, 2026", "lang": "EN" },
              "deadline": "2026-01-14T18:00:00",
              "amount": "0.00",
              "type": "FREE_CANCELLATION"
            },
            "guarantee": {
              "guaranteeType": "CREDIT_CARD",
              "holdIndicator": true
            }
          },
          "self": "https://test.api.amadeus.com/v3/shopping/hotel-offers/OFFER_123"
        }
      ]
    }
  ]
}
```

---

### 3. Hotel Offer by ID (Get Single Offer)

**Endpoint**: `GET /v3/shopping/hotel-offers/{offerId}`

---

## Request/Response Mapping

### Search Parameters → Amadeus Request

| Our Param | Amadeus Param | Notes |
|-----------|---------------|-------|
| `destination` (city name) | `cityCode` (via geo lookup) | Need city code lookup first |
| `checkIn` | `checkInDate` | YYYY-MM-DD |
| `checkOut` | `checkOutDate` | YYYY-MM-DD |
| `guests` (adults) | `adults` | Default 2 |
| `rooms` | `roomQuantity` | Default 1 |
| `minPrice` / `maxPrice` | Client-side filter | Not in API |
| `propertyTypes` | Client-side filter | Not in API |
| `amenities` | Client-side filter | Not in API |
| `minRating` | Client-side filter | Not in API |
| `currency` | `currency` | ISO 4217, default USD |

---

### Amadeus Response → Domain Model

```typescript
// Property mapping
{
  id: hotel.hotelId,
  name: hotel.name,
  type: mapHotelType(hotel), // inferred from rating/amenities
  rating: hotel.rating,
  reviewCount: undefined, // not provided
  location: {
    address: hotel.address.lines.join(", "),
    city: hotel.address.cityName,
    country: hotel.address.countryCode,
    coordinates: hotel.geoCode,
    neighborhood: undefined,
    distanceToCenter: hotel.distance ? `${hotel.distance.value} ${hotel.distance.unit}` : undefined,
  },
  images: hotel.media?.map(m => m.uri) || [],
  amenities: hotel.amenities?.map(mapAmensity) || [],
  rooms: offers.flatMap(offer => mapRoom(offer)),
  checkIn: "15:00", // Amadeus doesn't provide, use standard
  checkOut: "11:00",
  policies: hotel.policies || [],
  deepLink: offer.self || `https://amadeus.com/hotels/${hotel.hotelId}`,
  freshness: new Date().toISOString(),
  source: "amadeus",
  isDemo: false,
}

// Room mapping per offer
{
  id: offer.id,
  name: offer.room.description.text,
  description: offer.room.description.text,
  capacity: offer.guests.adults,
  pricePerNight: {
    amount: Math.round(parseFloat(offer.price.variations.average?.base || offer.price.base)),
    currency: offer.price.currency,
  },
  totalPrice: {
    amount: Math.round(parseFloat(offer.price.total)),
    currency: offer.price.currency,
  },
  amenities: [], // room-level amenities not in API
  images: [],
  cancellationPolicy: offer.policies.cancellation?.description?.text,
  isRefundable: offer.policies.cancellation?.type === "FREE_CANCELLATION",
}
```

---

## Property and Room Model

### Property Fields (from domain)

| Field | Source | Notes |
|-------|--------|-------|
| `id` | `hotel.hotelId` | Amadeus hotel ID |
| `name` | `hotel.name` | |
| `type` | Inferred | `hotel` | `apartment` | `hostel` | `resort` | `boutique` | `villa` |
| `rating` | `hotel.rating` | 0-5 scale |
| `reviewCount` | N/A | Not provided by Amadeus |
| `location` | `hotel.address`, `hotel.geoCode` | |
| `images` | `hotel.media` | Filter by category |
| `amenities` | `hotel.amenities` | Map to our enum |
| `rooms` | From offers | One room per offer |
| `checkIn` / `checkOut` | Standard | 15:00 / 11:00 |
| `policies` | `hotel.policies` + offer policies | |
| `deepLink` | `offer.self` | Direct to Amadeus offer |
| `freshness` | Now | ISO datetime |
| `source` | `"amadeus"` | |
| `isDemo` | `false` | |

### Room Fields (from domain)

| Field | Source | Notes |
|-------|--------|-------|
| `id` | `offer.id` | Amadeus offer ID |
| `name` | `offer.room.description.text` | |
| `description` | Same | |
| `capacity` | `offer.guests.adults` | |
| `pricePerNight` | `offer.price.variations.average.base` | Nightly average |
| `totalPrice` | `offer.price.total` | Total for stay |
| `amenities` | N/A | Not in API |
| `images` | N/A | Not in API |
| `cancellationPolicy` | `offer.policies.cancellation.description.text` | |
| `isRefundable` | `offer.policies.cancellation.type === "FREE_CANCELLATION"` | |

---

## Nightly vs Total Price

- **Nightly price** (`pricePerNight`): Average base rate per night from `price.variations.average.base`
- **Total price** (`totalPrice`): Full stay amount from `price.total` (includes taxes/fees)
- **Taxes & Fees**: Separated in `price.taxes` array (code + amount)
- **Currency**: Preserved from `price.currency` (ISO 4217)

---

## Taxes and Fees

- Extracted from `offer.price.taxes` array
- Each tax: `{ code: string, amount: string }`
- Included in `totalPrice` but shown separately in breakdown

---

## Currency

- Request parameter: `currency` (ISO 4217)
- Response: `offer.price.currency`
- Preserve original currency in domain model
- No conversion in provider (conversion happens in UI via currency provider)

---

## Cancellation Policy

- From `offer.policies.cancellation`
- Fields: `description.text`, `deadline`, `amount`, `type`
- Types: `FREE_CANCELLATION`, `NON_REFUNDABLE`, `PARTIAL_REFUND`
- Map to `isRefundable` boolean and `cancellationPolicy` string

---

## Amenities

- From `hotel.amenities` (property-level)
- Map Amadeus codes to our `AMENITY_ICONS` keys
- Common codes: `WIFI`, `POOL`, `GYM`, `SPA`, `RESTAURANT`, `BAR`, `PARKING`, `AIR_CONDITIONING`, `ROOM_SERVICE`, `LAUNDRY`, `BREAKFAST`, `BALCONY`, `KITCHEN`, `WASHER`, `DRYER`, `ELEVATOR`, `FRONT_DESK_24H`, `SAFE`, `BUSINESS_CENTER`, `PET_FRIENDLY`, `AIRPORT_SHUTTLE`

---

## Rating

- `hotel.rating` (0-5, one decimal)
- No review count provided
- Display as-is with "X.X/5" format

---

## Location

- Address: `hotel.address.lines` + `postalCode` + `cityName` + `countryCode`
- Coordinates: `hotel.geoCode` (lat/lng)
- Distance to center: `hotel.distance` (value + unit)
- Neighborhood: Not provided

---

## Images and Attribution

- From `hotel.media` array
- Filter by `category`: `EXTERIOR`, `ROOM`, `LOBBY`, `RESTAURANT`, `POOL`, `GYM`, `SPA`, `BATHROOM`, `VIEW`, `MEETING_ROOM`
- Use first `EXTERIOR` or `ROOM` as hero image
- Attribution: "Hotel images via Amadeus"
- Fallback: `/placeholder-hotel.jpg`

---

## Rate Freshness

| Aspect | Details |
|--------|---------|
| **Cache TTL (Amadeus)** | ~15-60 minutes |
| **Our cache policy** | **NO CACHING** — always fresh search |
| **Reason** | Availability and prices change rapidly; cached data misleads users |
| **Deduplication** | Request deduplication only (in-memory, per user) |

---

## Availability/Expiration Behavior

- Offers have implicit expiration (booking window closes)
- No explicit `expires_at` like flights
- `freshness` = when we fetched
- If `getById` fails (404), treat as unavailable
- Do not fabricate availability

---

## Timeout and Retry Policy

| Failure Type | Retry | Max Retries | Backoff |
|--------------|-------|-------------|---------|
| Network timeout | ✅ | 2 | 500ms, 1000ms |
| 5xx server error | ✅ | 2 | 500ms, 1000ms |
| 429 rate limit | ✅ | 1 | 2000ms (respect `Retry-After`) |
| 401/403 auth error | ❌ | 0 | — |
| 400 bad request | ❌ | 0 | — |
| 404 not found | ❌ | 0 | — |
| Malformed response | ❌ | 0 | — |

**Timeouts**: Connect 5s, Response 20s, Total 30s

---

## Rate-Limit Behavior

| Endpoint | Limit | Window | Enforcement |
|----------|-------|--------|-------------|
| Hotel List by City (Reference Data) | ~1000/min* | Per account | Amadeus-enforced |
| Hotel Offers (Shopping) | ~200/min* | Per account | Amadeus-enforced |
| Hotel Offer by ID | ~200/min* | Per account | Amadeus-enforced |

*Rate limits vary by Self-Service account tier; actual limits shown in developer portal.

**Client-side protection**: Token bucket (30 req/min per user)

---

## Demo Fallback Behavior

| Trigger | Behavior |
|---------|----------|
| `STAY_PROVIDER=demo` | Always demo |
| `AMADEUS_CLIENT_ID` not set | Log warning, fallback to demo |
| Authentication failure | Log error, fallback to demo |
| 429/5xx transient | Retry, then fallback to demo |
| 401/403 auth error | Log error, fallback to demo |
| Malformed response | Log error, fallback to demo |

**UI Indicators**:
- Badge: "Demo stays" / "Live stays"
- Toast: "Using demo stays (live provider unavailable)"

---

## Environment Variables

```env
# Stay search provider
# Options: demo | amadeus | liteapi
STAY_PROVIDER=demo

# Amadeus Hotel Search API
# Get credentials at https://developers.amadeus.com
AMADEUS_CLIENT_ID=
AMADEUS_CLIENT_SECRET=
AMADEUS_BASE_URL=https://test.api.amadeus.com  # test or production

# Optional cache/timeout config
STAY_SEARCH_TIMEOUT_MS=30000        # 30s total timeout
STAY_MAX_RETRIES=2                  # Max retry attempts
STAY_CACHE_TTL_MS=0                 # No caching of availability (0 = disabled)
```

---

## Security and Privacy Considerations

| Aspect | Implementation |
|--------|----------------|
| **API Keys** | Server-only env vars; never in client bundle |
| **Request Privacy** | Only search params sent; no PII |
| **Response Caching** | No caching of availability; city codes cached 24h |
| **Client Exposure** | Provider URLs/tokens never exposed to browser |
| **Logging** | Redact tokens, full guest data, payment info |
| **PII** | No guest PII sent in search; only counts |

---

## Test Strategy

### Unit Tests (Vitest)

| Test | Description |
|------|-------------|
| Valid Amadeus response parsing | Normalize property + rooms to domain model |
| Malformed response | Handle missing/invalid fields gracefully |
| Invalid dates | Reject past dates, invalid formats |
| Invalid destination | Validate city exists |
| Missing credentials | Fallback to demo |
| Authentication failure | Fallback to demo with warning |
| Timeout | Respect timeout, retry transient |
| 429 rate limit | Respect Retry-After |
| Provider 5xx | Retry on server errors |
| Empty results | Return empty properties array |
| Demo fallback | Seamless fallback when provider unavailable |
| Secret not exposed | Verify no tokens in client bundle |
| Save-to-trip behavior | Duplicate prevention by reference |
| Duplicate saves | Prevent duplicate property+room saves |
| Multiple room types | Each offer → separate room |
| Nightly vs total price | Both mapped correctly |
| Taxes & fees | Separated in breakdown |
| Currency preservation | Original currency kept |
| Cancellation policy | Mapped to isRefundable + text |
| Amenities mapping | Amadeus codes → our enum |
| Rating preservation | 0-5 scale kept |
| Image handling | First exterior/room as hero |
| Deep link | Amadeus offer URL |

### Integration Tests

| Test | Description |
|------|-------------|
| End-to-end search | Paris 4 nights with live provider |
| Multi-room search | 2 rooms, 4 guests |
| Filters applied | Price, type, amenities, rating |
| Property by ID | Fetch single property |
| Unavailable property | Handle 404 |
| Empty results | Valid search, no properties |
| Error fallback | Live→demo fallback chain |
| Save-to-trip | Duplicate prevention by reference |

### Playwright E2E Tests

| Test | Description |
|------|-------------|
| Demo hotel search | Page loads, demo results |
| Live provider search | Mock Amadeus responses |
| Filters | Price, type, amenities, rating |
| Map/list toggle | View switcher |
| Loading state | Skeleton loaders |
| No results | "No stays found" state |
| Error fallback | Provider error → demo notice |
| Save to trip | Duplicate prevention |
| Compare mode | Select up to 3 |
| Mobile layout | 375px responsive |
| Accessibility | Labels, keyboard nav |
| Image fallback | Broken image → placeholder |

---

## Implementation Checklist

- [ ] Create design doc (this file)
- [ ] Create Amadeus provider adapter (`src/lib/providers/amadeus.ts`)
- [ ] Add Zod schemas for Amadeus responses
- [ ] Add OAuth token management (cache + refresh)
- [ ] Add city code lookup (geo → cityCode)
- [ ] Add retry/timeout logic
- [ ] Add error handling (429, 401, 5xx, malformed)
- [ ] Add demo fallback
- [ ] Update factory to select provider
- [ ] Update stay search page UI (live/demo badges)
- [ ] Update StayCard for live offer indicators
- [ ] Add unit tests
- [ ] Add integration tests
- [ ] Add Playwright E2E tests
- [ ] Update `.env.example`
- [ ] Update README.md
- [ ] Create QA report
- [ ] Run full CI pipeline

---

## Rollback Plan

```bash
# Disable real provider
vercel env add STAY_PROVIDER demo

# Verify demo mode works
curl -f https://span.app/search/stays
```

---

## File Reference

| File | Purpose |
|------|---------|
| `src/lib/providers/amadeus.ts` | Amadeus provider implementation |
| `src/lib/providers/factory.ts` | Provider factory (updated) |
| `src/lib/domain/stay.ts` | Domain types (existing) |
| `src/components/travel/StayCard.tsx` | Stay display (existing) |
| `src/app/search/stays/page.tsx` | Search page (existing) |
| `src/app/api/trips/[id]/saved-items/route.ts` | Save to trip (existing) |