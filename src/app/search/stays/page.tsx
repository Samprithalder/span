"use client";

import { Building2, Calendar, Filter, Home, Hotel, Loader2, Mountain, Sparkles, Waves, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StayCard } from "@/components/travel/StayCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import type { StaySearchParams, StaySearchResult } from "@/lib/domain/stay";
import { getStayProvider } from "@/lib/providers/factory";
import { cn, formatDate } from "@/lib/utils";

const PROPERTY_TYPES = [
  { value: "hotel", label: "Hotel", icon: Building2 },
  { value: "apartment", label: "Apartment", icon: Home },
  { value: "hostel", label: "Hostel", icon: Sparkles },
  { value: "resort", label: "Resort", icon: Waves },
  { value: "boutique", label: "Boutique Hotel", icon: Sparkles },
  { value: "villa", label: "Villa", icon: Mountain },
] as const;

const AMENITIES = [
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
] as const;

const AMENITY_LABELS: Record<string, string> = {
  wifi: "WiFi",
  pool: "Pool",
  gym: "Gym",
  spa: "Spa",
  restaurant: "Restaurant",
  bar: "Bar",
  parking: "Parking",
  "air-conditioning": "A/C",
  "room-service": "Room Service",
  laundry: "Laundry",
  breakfast: "Breakfast",
  balcony: "Balcony",
  kitchen: "Kitchen",
  washer: "Washer",
  dryer: "Dryer",
  elevator: "Elevator",
  "front-desk-24h": "24h Reception",
  safe: "Safe",
  "business-center": "Business Center",
  "pet-friendly": "Pet Friendly",
  "airport-shuttle": "Airport Shuttle",
};

const POPULAR_DESTINATIONS = [
  { value: "Paris", label: "Paris, France" },
  { value: "London", label: "London, UK" },
  { value: "Tokyo", label: "Tokyo, Japan" },
  { value: "New York", label: "New York, USA" },
  { value: "Barcelona", label: "Barcelona, Spain" },
  { value: "Rome", label: "Rome, Italy" },
  { value: "Amsterdam", label: "Amsterdam, Netherlands" },
  { value: "Berlin", label: "Berlin, Germany" },
  { value: "Lisbon", label: "Lisbon, Portugal" },
  { value: "Copenhagen", label: "Copenhagen, Denmark" },
] as const;

export default function StaySearchPage() {
  const [params, setParams] = useState<StaySearchParams>({
    destination: "Paris",
    checkIn: "2026-01-15",
    checkOut: "2026-01-19",
    guests: 2,
    rooms: 1,
    minPrice: undefined,
    maxPrice: undefined,
    propertyTypes: [],
    amenities: [],
    minRating: undefined,
  });
  const [results, setResults] = useState<StaySearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [comparing, setComparing] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const provider = getStayProvider();

  const search = useCallback(async () => {
    if (!params.destination || !params.checkIn || !params.checkOut) return;

    setLoading(true);
    setError(null);

    try {
      const searchResult = await provider.search(params);
      setResults(searchResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
      setResults(null);
    } finally {
      setLoading(false);
    }
  }, [params, provider]);

  // Auto-search on mount (runs only on client)
  useEffect(() => {
    if (!results && !loading) {
      search();
    }
  }, []);

  // Compute nights using useMemo to avoid hydration mismatch
  const nights = useMemo(() => {
    const checkIn = new Date(params.checkIn);
    const checkOut = new Date(params.checkOut);
    return Math.ceil((checkOut.getTime() - checkIn.getTime()) / 86400000);
  }, [params.checkIn, params.checkOut]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    search();
  };

  const toggleCompare = (stayId: string) => {
    setComparing((prev) => {
      const next = new Set(prev);
      if (next.has(stayId)) next.delete(stayId);
      else if (next.size < 3) next.add(stayId);
      return next;
    });
  };

  const handleSave = (stay: any, roomId?: string) => {
    const key = roomId ? `${stay.id}-${roomId}` : stay.id;
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-base">
      {/* Hero */}
      <section className="relative py-12 lg:py-16 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-surface to-base" />
        <div className="container-content relative">
          <Badge variant="demo" className="mb-4 inline-flex">
            <Hotel className="h-3 w-3 mr-1" />
            Demo Mode — Simulated stay data
          </Badge>
          <h1 className="font-display text-3xl lg:text-4xl font-bold text-text mb-2">
            Search <span className="gradient-warm">stays</span>
          </h1>
          <p className="text-text-muted">Find hotels, apartments, and unique stays with maps and filters</p>
        </div>
      </section>

      {/* Search Form & Results */}
      <section className="py-8 lg:py-12">
        <div className="container-content">
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Search Form */}
            <aside className="lg:w-80 flex-shrink-0">
              <Card variant="default" className="sticky top-24">
                <form onSubmit={handleSubmit} className="p-4 space-y-4">
                  <h3 className="font-semibold text-text mb-2">Search Stays</h3>

                  <div>
                    <label className="label-base">Destination</label>
                    <Select value={params.destination} onValueChange={(v) => setParams((p) => ({ ...p, destination: v }))} triggerClassName="w-full">
                      <SelectTrigger>
                        <SelectValue placeholder="Where to?" />
                      </SelectTrigger>
                      <SelectContent>
                        {POPULAR_DESTINATIONS.map((d) => (
                          <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label-base">Check-in</label>
                      <Input
                        type="date"
                        value={params.checkIn}
                        onChange={(e) => setParams((p) => ({ ...p, checkIn: e.target.value }))}
                        min="2026-01-01"
                        leftIcon={<Calendar className="h-4 w-4" />}
                      />
                    </div>
                    <div>
                      <label className="label-base">Check-out</label>
                      <Input
                        type="date"
                        value={params.checkOut}
                        onChange={(e) => setParams((p) => ({ ...p, checkOut: e.target.value }))}
                        min={params.checkIn}
                        leftIcon={<Calendar className="h-4 w-4" />}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label-base">Guests</label>
                      <Select value={String(params.guests)} onValueChange={(v) => setParams((p) => ({ ...p, guests: parseInt(v, 10) }))} triggerClassName="w-full">
                        <SelectTrigger>
                          <SelectValue placeholder="Guests" />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                            <SelectItem key={n} value={String(n)}>{n} {n === 1 ? "Guest" : "Guests"}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="label-base">Rooms</label>
                      <Select value={String(params.rooms)} onValueChange={(v) => setParams((p) => ({ ...p, rooms: parseInt(v, 10) }))} triggerClassName="w-full">
                        <SelectTrigger>
                          <SelectValue placeholder="Rooms" />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <SelectItem key={n} value={String(n)}>{n} {n === 1 ? "Room" : "Rooms"}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full"
                    onClick={() => setShowFilters(!showFilters)}
                  >
                    {showFilters ? <X className="h-4 w-4 mr-2" /> : <Filter className="h-4 w-4 mr-2" />}
                    {showFilters ? "Hide Filters" : "More Filters"}
                  </Button>

                  {showFilters && (
                    <div className="space-y-4 border-t border-border pt-4 animate-slide-down">
                      {/* Price Range */}
                      <div>
                        <label className="label-base">Price Range (per night)</label>
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            type="number"
                            placeholder="Min"
                            value={params.minPrice || ""}
                            onChange={(e) => setParams((p) => ({ ...p, minPrice: e.target.value ? parseInt(e.target.value, 10) : undefined }))}
                          />
                          <Input
                            type="number"
                            placeholder="Max"
                            value={params.maxPrice || ""}
                            onChange={(e) => setParams((p) => ({ ...p, maxPrice: e.target.value ? parseInt(e.target.value, 10) : undefined }))}
                          />
                        </div>
                      </div>

                      {/* Property Types */}
                      <div>
                        <label className="label-base">Property Type</label>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {PROPERTY_TYPES.map((type) => (
                            <Badge
                              key={type.value}
                              variant="default"
                              className={cn(
                                "cursor-pointer transition-colors",
                                params.propertyTypes.includes(type.value)
                                  ? "border-accent-cool text-accent-cool bg-accent-cool/10"
                                  : "hover:border-accent-cool"
                              )}
                              onClick={() =>
                                setParams((p) => ({
                                  ...p,
                                  propertyTypes: p.propertyTypes.includes(type.value)
                                    ? p.propertyTypes.filter((t) => t !== type.value)
                                    : [...p.propertyTypes, type.value],
                                }))
                              }
                            >
                              <type.icon className="h-3 w-3 mr-1" />
                              {type.label}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      {/* Amenities */}
                      <div>
                        <label className="label-base">Amenities</label>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {AMENITIES.map((amenity) => (
                            <Badge
                              key={amenity}
                              variant="default"
                              className={cn(
                                "cursor-pointer transition-colors",
                                params.amenities.includes(amenity)
                                  ? "border-accent-cool text-accent-cool bg-accent-cool/10"
                                  : "hover:border-accent-cool"
                              )}
                              onClick={() =>
                                setParams((p) => ({
                                  ...p,
                                  amenities: p.amenities.includes(amenity)
                                    ? p.amenities.filter((a) => a !== amenity)
                                    : [...p.amenities, amenity],
                                }))
                              }
                            >
                              {AMENITY_LABELS[amenity]}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      {/* Rating */}
                      <div>
                        <label className="label-base">Minimum Rating</label>
                        <Select value={params.minRating ? String(params.minRating) : ""} onValueChange={(v) => setParams((p) => ({ ...p, minRating: v ? parseFloat(v) : undefined }))} triggerClassName="w-full">
                          <SelectTrigger>
                            <SelectValue placeholder="Any" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="">Any Rating</SelectItem>
                            {[3, 3.5, 4, 4.5, 5].map((r) => (
                              <SelectItem key={r} value={r.toString()}>{r}+ stars</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}

                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Searching...
                      </>
                    ) : (
                      "Search Stays"
                    )}
                  </Button>
                </form>
              </Card>
            </aside>

            {/* Results */}
            <div className="flex-1 min-w-0">
              {/* Results Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-semibold text-text">
                    {results ? `${results.properties.length} stays found` : "Search for stays"}
                  </h2>
                  <p className="text-sm text-text-muted">
                    {params.destination} • {formatDate(params.checkIn)} – {formatDate(params.checkOut)}
                    • {nights} night{nights !== 1 ? "s" : ""}
                    • {params.guests} guest{params.guests !== 1 ? "s" : ""}
                    • {params.rooms} room{params.rooms !== 1 ? "s" : ""}
                  </p>
                </div>
                {comparing.size > 0 && (
                  <Badge variant="live" className="flex items-center gap-1">
                    <Filter className="h-3 w-3" />
                    Comparing {comparing.size} propert{comparing.size !== 1 ? "ies" : "y"}
                  </Badge>
                )}
              </div>

              {/* Error State */}
              {error && (
                <Card variant="default" className="mb-6 border-error/30 bg-error/10">
                  <div className="p-4 flex items-center gap-3">
                    <X className="h-5 w-5 text-error" />
                    <div>
                      <p className="font-medium text-error">Search failed</p>
                      <p className="text-sm text-text-muted">{error}</p>
                    </div>
                  </div>
                </Card>
              )}

              {/* Loading State */}
              {loading && !results && (
                <div className="space-y-4" role="status" aria-label="Loading stays">
                  {[1, 2, 3, 4].map((i) => (
                    <Card key={i} variant="default" className="animate-pulse">
                      <div className="p-4 space-y-3">
                        <div className="h-4 w-1/4 bg-surface-elevated rounded" />
                        <div className="h-4 w-1/2 bg-surface-elevated rounded" />
                        <div className="grid grid-cols-3 gap-4">
                          <div className="h-10 bg-surface-elevated rounded" />
                          <div className="h-10 bg-surface-elevated rounded" />
                          <div className="h-10 bg-surface-elevated rounded" />
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              {/* Results */}
              {results && results.properties.length === 0 && !loading && (
                <Card variant="default" className="text-center py-12">
                  <Hotel className="h-12 w-12 mx-auto text-text-muted mb-4" />
                  <h3 className="font-medium text-text mb-2">No stays found</h3>
                  <p className="text-text-muted mb-4">Try adjusting your filters or dates</p>
                  <Button variant="secondary" onClick={() => setParams((p) => ({ ...p, destination: "" }))}>
                    Clear search
                  </Button>
                </Card>
              )}

              {results && results.properties.length > 0 && (
                <div className="space-y-4" role="list" aria-label="Stay results">
                  {results.properties.map((stay) => (
                    <StayCard
                      key={stay.id}
                      stay={stay}
                      checkIn={params.checkIn}
                      checkOut={params.checkOut}
                      guests={params.guests}
                      rooms={params.rooms}
                      onSave={handleSave}
                      saved={savedIds.has(stay.id)}
                      onCompare={() => toggleCompare(stay.id)}
                      comparing={comparing.has(stay.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}