"use client";

import { useState, useCallback } from "react";
import { FlightCard } from "@/components/travel/FlightCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import { Loader2, Plane, Calendar, Users, ChevronLeft, ChevronRight, Filter, X, MapPin, ArrowRightLeft } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { getFlightProvider } from "@/lib/providers/factory";
import { FlightSearchParams, FlightSearchResult } from "@/lib/domain/flight";

const CABIN_OPTIONS = [
  { value: "economy", label: "Economy" },
  { value: "premium", label: "Premium Economy" },
  { value: "business", label: "Business" },
  { value: "first", label: "First" },
] as const;

const POPULAR_AIRPORTS = [
  { code: "JFK", label: "JFK — New York" },
  { code: "LAX", label: "LAX — Los Angeles" },
  { code: "LHR", label: "LHR — London" },
  { code: "CDG", label: "CDG — Paris" },
  { code: "FRA", label: "FRA — Frankfurt" },
  { code: "NRT", label: "NRT — Tokyo" },
  { code: "SIN", label: "SIN — Singapore" },
  { code: "DXB", label: "DXB — Dubai" },
  { code: "SYD", label: "SYD — Sydney" },
  { code: "HKG", label: "HKG — Hong Kong" },
] as const;

export default function FlightSearchPage() {
  const [params, setParams] = useState<FlightSearchParams>({
    origin: "JFK",
    destination: "LHR",
    departureDate: "2026-01-15",
    returnDate: undefined,
    passengers: 1,
    cabin: "economy",
  });
  const [results, setResults] = useState<FlightSearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roundTrip, setRoundTrip] = useState(true);
  const [comparing, setComparing] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const provider = getFlightProvider();

  const search = useCallback(async () => {
    if (!params.origin || !params.destination || !params.departureDate) return;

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    search();
  };

  const swapAirports = () => {
    setParams((prev) => ({ ...prev, origin: prev.destination, destination: prev.origin }));
  };

  const toggleCompare = (flightId: string) => {
    setComparing((prev) => {
      const next = new Set(prev);
      if (next.has(flightId)) next.delete(flightId);
      else if (next.size < 3) next.add(flightId);
      return next;
    });
  };

  const handleSave = (flight: any) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(flight.id)) next.delete(flight.id);
      else next.add(flight.id);
      return next;
    });
  };

  // Auto-search on mount
  if (typeof window !== "undefined" && !results && !loading) {
    search();
  }

  return (
    <div className="min-h-screen bg-base">
      {/* Hero */}
      <section className="relative py-12 lg:py-16 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-surface to-base" />
        <div className="container-content relative">
          <Badge variant="demo" className="mb-4 inline-flex">
            <Plane className="h-3 w-3 mr-1" />
            Demo Mode — Simulated flight data
          </Badge>
          <h1 className="font-display text-3xl lg:text-4xl font-bold text-text mb-2">
            Search <span className="gradient-cool">flights</span>
          </h1>
          <p className="text-text-muted">Compare times, prices, baggage, and book with confidence</p>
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
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold text-text">Search Flights</h3>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={swapAirports}
                      aria-label="Swap origin and destination"
                    >
                      <ArrowRightLeft className="h-4 w-4" />
                    </Button>
                  </div>

                  <div>
                    <label className="label-base">From</label>
                    <Select value={params.origin} onValueChange={(v) => setParams((p) => ({ ...p, origin: v }))} triggerClassName="w-full">
                      <SelectTrigger>
                        <SelectValue placeholder="Origin" />
                      </SelectTrigger>
                      <SelectContent>
                        {POPULAR_AIRPORTS.map((a) => (
                          <SelectItem key={a.code} value={a.code}>{a.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="label-base">To</label>
                    <Select value={params.destination} onValueChange={(v) => setParams((p) => ({ ...p, destination: v }))} triggerClassName="w-full">
                      <SelectTrigger>
                        <SelectValue placeholder="Destination" />
                      </SelectTrigger>
                      <SelectContent>
                        {POPULAR_AIRPORTS.map((a) => (
                          <SelectItem key={a.code} value={a.code}>{a.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label-base">Departure</label>
                      <Input
                        type="date"
                        value={params.departureDate}
                        onChange={(e) => setParams((p) => ({ ...p, departureDate: e.target.value }))}
                        min="2026-01-01"
                        leftIcon={<Calendar className="h-4 w-4" />}
                      />
                    </div>
                    <div>
                      <label className="label-base">Return</label>
                      <Input
                        type="date"
                        value={params.returnDate || ""}
                        onChange={(e) => setParams((p) => ({ ...p, returnDate: e.target.value || undefined }))}
                        min={params.departureDate}
                        disabled={!roundTrip}
                        leftIcon={<Calendar className="h-4 w-4" />}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant={roundTrip ? "primary" : "secondary"}
                      size="sm"
                      className="flex-1"
                      onClick={() => setRoundTrip(!roundTrip)}
                    >
                      {roundTrip ? "Round Trip" : "One Way"}
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label-base">Passengers</label>
                      <Select value={String(params.passengers)} onValueChange={(v) => setParams((p) => ({ ...p, passengers: parseInt(v) }))} triggerClassName="w-full">
                        <SelectTrigger>
                          <SelectValue placeholder="Passengers" />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                            <SelectItem key={n} value={String(n)}>{n} {n === 1 ? "Adult" : "Adults"}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="label-base">Cabin</label>
                      <Select value={params.cabin} onValueChange={(v) => setParams((p) => ({ ...p, cabin: v as FlightSearchParams["cabin"] }))} triggerClassName="w-full">
                        <SelectTrigger>
                          <SelectValue placeholder="Cabin" />
                        </SelectTrigger>
                        <SelectContent>
                          {CABIN_OPTIONS.map((c) => (
                            <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Searching...
                      </>
                    ) : (
                      "Search Flights"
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
                    {results ? `${results.offers.length} flights found` : "Search for flights"}
                  </h2>
                  <p className="text-sm text-text-muted">
                    {params.origin} → {params.destination} • {formatDate(params.departureDate)}
                    {params.returnDate && ` – ${formatDate(params.returnDate)}`}
                    • {params.passengers} {params.passengers === 1 ? "passenger" : "passengers"}
                    • {CABIN_OPTIONS.find((c) => c.value === params.cabin)?.label}
                  </p>
                </div>
                {comparing.size > 0 && (
                  <Badge variant="live" className="flex items-center gap-1">
                    <Filter className="h-3 w-3" />
                    Comparing {comparing.size} flight{comparing.size !== 1 ? "s" : ""}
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
                <div className="space-y-4" role="status" aria-label="Loading flights">
                  {[1, 2, 3, 4, 5].map((i) => (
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
              {results && results.offers.length === 0 && !loading && (
                <Card variant="default" className="text-center py-12">
                  <Plane className="h-12 w-12 mx-auto text-text-muted mb-4" />
                  <h3 className="font-medium text-text mb-2">No flights found</h3>
                  <p className="text-text-muted mb-4">Try adjusting your dates, airports, or filters</p>
                  <Button variant="secondary" onClick={() => setParams((p) => ({ ...p, origin: "", destination: "" }))}>
                    Clear search
                  </Button>
                </Card>
              )}

              {results && results.offers.length > 0 && (
                <div className="space-y-4" role="list" aria-label="Flight results">
                  {results.offers.map((flight) => (
                    <FlightCard
                      key={flight.id}
                      flight={flight}
                      onSave={handleSave}
                      saved={savedIds.has(flight.id)}
                      onCompare={() => toggleCompare(flight.id)}
                      comparing={comparing.has(flight.id)}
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