"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { notFound } from "next/navigation";
import { useEffect, useState } from "react";
import { ResearchDrawer } from "@/components/travel/ResearchDrawer";
import { TripTimeline } from "@/components/travel/TripTimeline";
import type { Trip } from "@/lib/domain/trip";
import { TripHeader, TripMap, TripSidebar } from "./TripComponents";

interface TripClientProps {
  tripId: string;
}

export function TripClient({ tripId }: TripClientProps) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadTrip = async () => {
      try {
        // Demo trips load from localStorage (both demo- and trip- prefixes)
        if (tripId.startsWith("demo-") || tripId.startsWith("trip-")) {
          const trips = JSON.parse(localStorage.getItem("span-trips") || "[]");
          const trip = trips.find((t: any) => t.id === tripId);
          if (mounted) {
            if (trip) {
              setTrip(trip);
            } else {
              setError("Trip not found");
            }
          }
          return;
        }

        // Database trips load from API
        const response = await fetch(`/api/trips/${tripId}`, {
          credentials: "include",
        });

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error("Trip not found");
          }
          if (response.status === 403) {
            throw new Error("You don't have access to this trip");
          }
          throw new Error("Failed to load trip");
        }

        const data = await response.json();
        if (mounted) {
          setTrip(data);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Failed to load trip");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadTrip();

    return () => {
      mounted = false;
    };
  }, [tripId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-base flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent-cool" />
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="min-h-screen bg-base flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <AlertTriangle className="h-12 w-12 text-error mx-auto mb-4" />
          <h2 className="font-display text-2xl font-bold text-text mb-2">
            {error === "Trip not found" ? "Trip Not Found" : "Access Denied"}
          </h2>
          <p className="text-text-muted mb-6">{error}</p>
          <a href="/trips/new" className="inline-flex items-center gap-2 text-accent-cool hover:underline">
            Create a new trip
          </a>
        </div>
      </div>
    );
  }

  const tripData = trip!;

  return (
    <div className="min-h-screen bg-base">
      <TripHeader trip={tripData} />

      <div className="container-content pb-16">
        <div className="grid lg:grid-cols-4 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-3 space-y-8">
            {/* Timeline */}
            <TripTimeline
              trip={tripData}
              onAddActivity={(day) => console.log("Add activity to day", day)}
              onAddTransport={() => console.log("Add transport")}
              onAddAccommodation={() => console.log("Add accommodation")}
            />

            {/* Route Map */}
            <TripMap trip={tripData} />
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24">
              <TripSidebar trip={tripData} />
            </div>
          </div>
        </div>
      </div>

      {/* Research Drawer */}
      <ResearchDrawer
        destination={tripData.destinations[0]?.city ?? ""}
        tripId={tripData.id}
        open={false}
      />
    </div>
  );
}