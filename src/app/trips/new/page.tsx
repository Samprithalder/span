"use client";

import { ArrowRight, Calendar, Loader2, MapPin, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { TripCreateParams } from "@/lib/domain/trip";
import { cn, formatDate } from "@/lib/utils";

const STEPS = [
  { id: "basics", label: "Basics", icon: Sparkles },
  { id: "destinations", label: "Destinations", icon: MapPin },
  { id: "review", label: "Review", icon: ArrowRight },
] as const;

const TIMEZONES = [
  "UTC", "Europe/London", "Europe/Paris", "Europe/Berlin", "Europe/Rome",
  "Europe/Madrid", "Europe/Amsterdam", "America/New_York", "America/Chicago",
  "America/Denver", "America/Los_Angeles", "Asia/Tokyo", "Asia/Shanghai",
  "Asia/Singapore", "Asia/Dubai", "Australia/Sydney", "Pacific/Auckland",
];

const CURRENCIES = [
  { code: "USD", label: "USD — US Dollar" },
  { code: "EUR", label: "EUR — Euro" },
  { code: "GBP", label: "GBP — British Pound" },
  { code: "JPY", label: "JPY — Japanese Yen" },
  { code: "CAD", label: "CAD — Canadian Dollar" },
  { code: "AUD", label: "AUD — Australian Dollar" },
  { code: "CHF", label: "CHF — Swiss Franc" },
  { code: "CNY", label: "CNY — Chinese Yuan" },
];

export default function NewTripPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState<TripCreateParams>({
    title: "",
    description: "",
    startDate: "2026-02-01",
    endDate: "2026-02-08",
    timezone: "UTC",
    baseCurrency: "USD",
    localCurrency: "EUR",
  } satisfies TripCreateParams);
  const [destinations, setDestinations] = useState<Array<{ city: string; country: string }>>([]);
  const [newDestination, setNewDestination] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateField = useCallback((field: keyof TripCreateParams, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setError(null);
  }, []);

  const addDestination = () => {
    if (!newDestination.trim()) return;
    const [city, country] = newDestination.split(",").map((s) => s.trim());
    setDestinations((prev) => [...prev, { city: city || newDestination, country: country || "" }]);
    setNewDestination("");
  };

  const removeDestination = (index: number) => {
    setDestinations((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.title.trim()) {
      setError("Trip title is required");
      return;
    }
    if (new Date(formData.startDate) >= new Date(formData.endDate)) {
      setError("End date must be after start date");
      return;
    }
    if (destinations.length === 0) {
      setError("Add at least one destination");
      return;
    }

    setLoading(true);

    try {
      // Check if we're in demo mode (no Clerk configured)
      const isDemo = process.env["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"] === undefined ||
        process.env["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"] === "";

      if (isDemo) {
        // Demo mode: create trip in localStorage
        const trip = {
          id: `trip-${Date.now()}`,
          ...formData,
          destinations: destinations.map((d, i) => ({
            ...d,
            id: `dest-${i}`,
            coordinates: { lat: 0, lng: 0 },
            arrivalDate: formData.startDate,
            departureDate: formData.endDate,
            timezone: formData.timezone,
          })),
          transport: [],
          accommodations: [],
          activities: [],
          research: [],
          currency: {
            baseCurrency: formData.baseCurrency,
            localCurrency: formData.localCurrency,
          },
          collaborators: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          status: "planning" as const,
        };

        // Save to localStorage
        const existing = JSON.parse(localStorage.getItem("span-trips") || "[]");
        localStorage.setItem("span-trips", JSON.stringify([trip, ...existing]));

        router.push(`/trips/${trip.id}`);
      } else {
        // Authenticated mode: create trip via API
        const response = await fetch("/api/trips", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            ...formData,
            destinations: destinations.map((d) => ({
              city: d.city,
              country: d.country,
            })),
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          if (response.status === 401) {
            throw new Error("Please sign in to create trips");
          }
          throw new Error(errorData.error || "Failed to create trip");
        }

        const trip = await response.json();
        router.push(`/trips/${trip.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create trip");
    } finally {
      setLoading(false);
    }
  };

  const canProceed = () => {
    switch (currentStep) {
      case 0:
        return formData.title.trim() && formData.startDate && formData.endDate;
      case 1:
        return destinations.length > 0;
      default:
        return true;
    }
  };

  const nights = Math.ceil(
    (new Date(formData.endDate).getTime() - new Date(formData.startDate).getTime()) / 86400000
  );

  return (
    <div className="min-h-screen bg-base">
      {/* Hero */}
      <section className="relative py-12 lg:py-16 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-surface to-base" />
        <div className="container-content relative">
          <Badge variant="demo" className="mb-4 inline-flex">
            <Sparkles className="h-3 w-3 mr-1" />
            Demo Mode — Trips saved locally
          </Badge>
          <h1 className="font-display text-3xl lg:text-4xl font-bold text-text mb-2">
            Create a <span className="gradient-warm">new trip</span>
          </h1>
          <p className="text-text-muted max-w-2xl">
            Set your dates, pick destinations, and we'll help you build the perfect itinerary.
          </p>
        </div>
      </section>

      {/* Wizard */}
      <section className="py-8 lg:py-12">
        <div className="container-content">
          <div className="max-w-3xl mx-auto">
            {/* Progress */}
            <div className="mb-8">
              <div className="flex items-center justify-between mb-4">
                {STEPS.map((step, index) => (
                  <div key={step.id} className="flex items-center gap-2">
                    <div
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center font-medium transition-all",
                        index < currentStep
                          ? "bg-accent-cool text-base"
                          : index === currentStep
                          ? "bg-accent-warm text-base"
                          : "bg-surface-elevated text-text-muted"
                      )}
                    >
                      {index < currentStep ? (
                        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        <step.icon className="h-5 w-5" />
                      )}
                    </div>
                    <span className={cn("hidden sm:block text-sm font-medium", index <= currentStep ? "text-text" : "text-text-muted")}>
                      {step.label}
                    </span>
                    {index < STEPS.length - 1 && (
                      <div
                        className={cn(
                          "hidden lg:block w-20 h-px",
                          index < currentStep ? "bg-accent-cool" : "bg-border"
                        )}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="mb-6 p-4 bg-error/10 border border-error/30 rounded-lg text-error text-sm">
                {error}
              </div>
            )}

            {/* Form */}
            <Card variant="default">
              <div className="p-6 lg:p-8">
                {/* Step 1: Basics */}
                {currentStep === 0 && (
                  <div className="space-y-6 animate-slide-up">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-text mb-4">Trip Basics</h3>
                    </div>

                    <div>
                      <Input
                        label="Trip Title"
                        placeholder="e.g., Japan Adventure 2026"
                        value={formData.title}
                        onChange={(e) => updateField("title", e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label className="label-base">Description (optional)</label>
                      <textarea
                        value={formData.description}
                        onChange={(e) => updateField("description", e.target.value)}
                        rows={3}
                        className="input-base resize-y"
                        placeholder="What's this trip about?"
                      />
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <Input
                          label="Start Date"
                          type="date"
                          value={formData.startDate}
                          onChange={(e) => updateField("startDate", e.target.value)}
                          min="2026-01-01"
                          leftIcon={<Calendar className="h-4 w-4" />}
                        />
                      </div>
                      <div>
                        <Input
                          label="End Date"
                          type="date"
                          value={formData.endDate}
                          onChange={(e) => updateField("endDate", e.target.value)}
                          min={formData.startDate}
                          leftIcon={<Calendar className="h-4 w-4" />}
                        />
                      </div>
                    </div>

                    <div className="grid md:grid-cols-3 gap-4">
                      <div>
                        <label className="label-base">Timezone</label>
                        <select
                          value={formData.timezone}
                          onChange={(e) => updateField("timezone", e.target.value)}
                          className="input-base"
                        >
                          {TIMEZONES.map((tz) => (
                            <option key={tz} value={tz}>{tz}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="label-base">Base Currency</label>
                        <select
                          value={formData.baseCurrency}
                          onChange={(e) => updateField("baseCurrency", e.target.value)}
                          className="input-base"
                        >
                          {CURRENCIES.map((c) => (
                            <option key={c.code} value={c.code}>{c.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="label-base">Local Currency</label>
                        <select
                          value={formData.localCurrency}
                          onChange={(e) => updateField("localCurrency", e.target.value)}
                          className="input-base"
                        >
                          {CURRENCIES.map((c) => (
                            <option key={c.code} value={c.code}>{c.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-border">
                      <Button
                        className="w-full sm:w-auto"
                        onClick={() => setCurrentStep(1)}
                        disabled={!canProceed()}
                      >
                        Continue
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Step 2: Destinations */}
                {currentStep === 1 && (
                  <div className="space-y-6 animate-slide-up">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-text mb-2">Destinations</h3>
                      <p className="text-text-muted">Add the places you'll visit in order</p>
                    </div>

                    <div className="space-y-3">
                      {destinations.map((dest, index) => (
                        <div key={index} className="flex items-center gap-3 p-3 bg-surface-elevated/50 rounded-lg border border-border">
                          <span className="w-8 h-8 rounded-full bg-accent-cool/10 flex items-center justify-center font-mono text-accent-cool">
                            {index + 1}
                          </span>
                          <div className="flex-1">
                            <div className="font-medium text-text">{dest.city}</div>
                            {dest.country && <div className="text-sm text-text-muted">{dest.country}</div>}
                          </div>
                          <Button variant="ghost" size="icon" onClick={() => removeDestination(index)} aria-label="Remove destination">
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <Input
                          value={newDestination}
                          onChange={(e) => setNewDestination(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addDestination()}
                          placeholder="Add destination (e.g., Tokyo, Japan)"
                          className="flex-1"
                          leftIcon={<MapPin className="h-4 w-4" />}
                        />
                        <Button onClick={addDestination} disabled={!newDestination.trim()}>
                          Add
                        </Button>
                      </div>
                    </div>

                    {destinations.length > 0 && (
                      <div className="pt-4 border-t border-border grid grid-cols-2 gap-4">
                        <Button variant="secondary" onClick={() => setCurrentStep(0)}>
                          <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="19" y1="12" x2="5" y2="12" />
                            <polyline points="12 19 5 12 12 5" />
                          </svg>
                          Back
                        </Button>
                        <Button className="ml-auto" onClick={() => setCurrentStep(2)} disabled={!canProceed()}>
                          Continue
                          <ArrowRight className="h-4 w-4 ml-2" />
                        </Button>
                      </div>
                    )}
                    {destinations.length === 0 && (
                      <div className="pt-4 border-t border-border">
                        <Button variant="secondary" onClick={() => setCurrentStep(0)}>
                          <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="19" y1="12" x2="5" y2="12" />
                            <polyline points="12 19 5 12 12 5" />
                          </svg>
                          Back
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {/* Step 3: Review */}
                {currentStep === 2 && (
                  <div className="space-y-6 animate-slide-up">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-text mb-2">Review & Create</h3>
                      <p className="text-text-muted">Double-check your trip details</p>
                    </div>

                    <div className="space-y-4">
                      <div className="p-4 bg-surface-elevated/50 rounded-lg border border-border">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-medium text-text">{formData.title}</div>
                            <div className="text-sm text-text-muted">{formData.description || "No description"}</div>
                          </div>
                          <Badge variant="demo">{nights} nights</Badge>
                        </div>
                      </div>

                      <div className="p-4 bg-surface-elevated/50 rounded-lg border border-border">
                        <div className="font-medium text-text mb-2">Dates</div>
                        <div className="flex items-center gap-4 text-sm text-text-muted">
                          <span><Calendar className="h-4 w-4 mr-1" /> {formatDate(formData.startDate)} – {formatDate(formData.endDate)}</span>
                          <span>({nights} nights)</span>
                        </div>
                      </div>

                      <div className="p-4 bg-surface-elevated/50 rounded-lg border border-border">
                        <div className="font-medium text-text mb-2">Destinations ({destinations.length})</div>
                        <div className="flex flex-wrap gap-2">
                          {destinations.map((d, i) => (
                            <Badge key={i} variant="default">{d.city}{d.country && `, ${d.country}`}</Badge>
                          ))}
                        </div>
                      </div>

                      <div className="p-4 bg-surface-elevated/50 rounded-lg border border-border">
                        <div className="font-medium text-text mb-2">Currencies</div>
                        <div className="flex items-center gap-4 text-sm text-text-muted">
                          <span>Base: <span className="font-mono">{formData.baseCurrency}</span></span>
                          <span>Local: <span className="font-mono">{formData.localCurrency}</span></span>
                          <span>Timezone: <span className="font-mono">{formData.timezone}</span></span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-border grid grid-cols-2 gap-4">
                      <Button variant="secondary" onClick={() => setCurrentStep(1)}>
                        <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="19" y1="12" x2="5" y2="12" />
                          <polyline points="12 19 5 12 12 5" />
                        </svg>
                        Back
                      </Button>
                      <Button className="ml-auto" onClick={handleSubmit} disabled={loading || !canProceed()}>
                        {loading ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            Creating...
                          </>
                        ) : (
                          <>
                            Create Trip
                            <ArrowRight className="h-4 w-4 ml-2" />
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}