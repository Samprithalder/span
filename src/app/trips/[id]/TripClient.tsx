"use client";

import { Loader2, } from "lucide-react";
import { notFound } from "next/navigation";
import { useEffect, useState } from "react";
import { ResearchDrawer } from "@/components/travel/ResearchDrawer";
import { TripTimeline } from "@/components/travel/TripTimeline";
import { TripHeader, TripMap, TripSidebar } from "./TripComponents";

interface TripClientProps {
  tripId: string;
}

export function TripClient({ tripId }: TripClientProps) {
  const [trip, setTrip] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadTrip = () => {
      try {
        const trips = JSON.parse(localStorage.getItem("span-trips") || "[]");
        const trip = trips.find((t: any) => t.id === tripId);
        if (trip) {
          setTrip(trip);
        } else {
          setError("Trip not found");
        }
      } catch (_err) {
        setError("Failed to load trip");
      } finally {
        setLoading(false);
      }
    };

    loadTrip();
  }, [tripId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-base flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent-cool" />
      </div>
    );
  }

  if (error || !trip) {
    return notFound();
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
        destination={tripData.destinations[0]?.city}
        tripId={tripData.id}
        open={false}
      />
    </div>
  );
}