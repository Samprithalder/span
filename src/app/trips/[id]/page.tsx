import { Metadata } from "next";
import { notFound } from "next/navigation";
import { TripTimeline } from "@/components/travel/TripTimeline";
import { Globe } from "@/components/travel/Globe";
import { CurrencyConverter } from "@/components/travel/CurrencyConverter";
import { ResearchDrawer } from "@/components/travel/ResearchDrawer";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MapPin, Calendar, Clock, Share2, Download, ChevronLeft, ChevronRight, Map, Settings, Loader2 } from "lucide-react";
import { cn, formatDate, formatTime } from "@/lib/utils";
import { Trip } from "@/lib/domain/trip";

interface TripPageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: TripPageProps): Promise<Metadata> {
  const { id } = await params;
  // Note: localStorage is not available during static generation
  // This will return a generic title during static generation
  // The actual title will be set client-side
  return {
    title: "Trip Details — Span",
    description: "View your trip details",
    robots: "noindex, nofollow",
  };
}

function TripHeader({ trip }: { trip: Trip }) {
  const nights = Math.ceil(
    (new Date(trip.endDate).getTime() - new Date(trip.startDate).getTime()) / 86400000
  );

  return (
    <header className="relative overflow-hidden">
      {/* Globe Visualization */}
      <div className="absolute inset-0 -z-10">
        <Globe
          trips={[
            {
              id: trip.id,
              name: trip.title,
              destinations: trip.destinations.map((d) => ({
                city: d.city,
                coordinates: d.coordinates,
              })),
            },
          ]}
          interactive={false}
          className="w-full h-full opacity-30"
        />
      </div>

      <div className="relative z-10 pt-20 pb-12 lg:pt-32 lg:pb-20">
        <div className="container-content">
          <div className="max-w-4xl mx-auto">
            {/* Status & Meta */}
            <div className="flex flex-wrap items-center gap-3 mb-6">
              <Badge variant={trip.status === "planning" ? "default" : trip.status === "confirmed" ? "live" : "stale"}>
                {trip.status}
              </Badge>
              <Badge variant="demo">Demo Trip</Badge>
              {trip.shareToken && (
                <Badge variant="default">Shared</Badge>
              )}
            </div>

            <h1 className="font-display text-4xl lg:text-5xl font-bold text-text mb-3">
              {trip.title}
            </h1>

            {trip.description && (
              <p className="text-lg text-text-muted mb-6">{trip.description}</p>
            )}

            {/* Key Info */}
            <div className="flex flex-wrap items-center gap-6 text-sm text-text-muted mb-8">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span>{formatDate(trip.startDate)} – {formatDate(trip.endDate)}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                <span>{nights} night{nights !== 1 ? "s" : ""}</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                <span>{trip.destinations.length} destination{trip.destinations.length !== 1 ? "s" : ""}</span>
              </div>
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                <span>{trip.currency.baseCurrency} → {trip.currency.localCurrency}</span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" asChild>
                <a href={`/trips/${trip.id}/edit`}>
                  <Settings className="h-4 w-4 mr-2" />
                  Edit Trip
                </a>
              </Button>
              <Button variant="ghost" size="sm">
                <Share2 className="h-4 w-4 mr-2" />
                Share
              </Button>
              <Button variant="ghost" size="sm">
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

function TripMap({ trip }: { trip: Trip }) {
  return (
    <Card variant="default" className="overflow-hidden">
      <div className="p-4 border-b border-border flex items-center justify-between">
        <h3 className="font-semibold text-text">Route Overview</h3>
        <Button variant="ghost" size="sm">
          <Map className="h-4 w-4 mr-2" />
          Full Screen
        </Button>
      </div>
      <div className="h-[400px]">
        <Globe
          trips={[
            {
              id: trip.id,
              name: trip.title,
              destinations: trip.destinations.map((d) => ({
                city: d.city,
                coordinates: d.coordinates,
              })),
            },
          ]}
          interactive={true}
        />
      </div>
    </Card>
  );
}

function TripSidebar({ trip }: { trip: Trip }) {
  const totalTransport = trip.transport.length;
  const totalStays = trip.accommodations.length;
  const totalActivities = trip.activities.length;
  const totalResearch = trip.research.length;

  return (
    <div className="space-y-4">
      {/* Currency Converter */}
      <Card variant="default">
        <div className="p-4 border-b border-border">
          <h3 className="font-semibold text-text">Currency</h3>
        </div>
        <div className="p-4">
          <CurrencyConverter />
        </div>
      </Card>

      {/* Quick Stats */}
      <Card variant="default">
        <div className="p-4">
          <h3 className="font-semibold text-text mb-4">Trip Summary</h3>
          <div className="grid grid-cols-2 gap-4">
            <StatCard icon={MapPin} label="Destinations" value={trip.destinations.length} />
            <StatCard icon={Calendar} label="Transport" value={totalTransport} />
            <StatCard icon={Clock} label="Activities" value={totalActivities} />
            <StatCard icon={MapPin} label="Research" value={totalResearch} />
          </div>
        </div>
      </Card>

      {/* Upcoming */}
      {trip.activities.length > 0 && (
        <Card variant="default">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold text-text">Upcoming Activities</h3>
            <Button variant="ghost" size="sm">View All</Button>
          </div>
          <div className="p-4 space-y-3">
            {trip.activities.slice(0, 3).map((activity) => (
              <div key={activity.id} className="flex items-center gap-3 p-2 bg-surface-elevated/50 rounded-lg">
                <div className="w-8 h-8 rounded-lg bg-accent-cool/10 flex items-center justify-center">
                  <span className="text-accent-cool font-mono">{activity.day}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-text truncate">{activity.title}</div>
                  <div className="text-sm text-text-muted">
                    Day {activity.day} • {activity.startTime || "All day"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: any; label: string; value: number }) {
  return (
    <div className="text-center p-3 bg-surface-elevated/50 rounded-lg">
      <Icon className="h-6 w-6 mx-auto text-accent-cool mb-2" />
      <div className="font-display text-2xl font-bold text-text">{value}</div>
      <div className="text-sm text-text-muted">{label}</div>
    </div>
  );
}

export default async function TripPage({ params }: TripPageProps) {
  const { id } = await params;
  const trips = JSON.parse(localStorage.getItem("span-trips") || "[]");
  const trip = trips.find((t: Trip) => t.id === id);

  if (!trip) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-base">
      <TripHeader trip={trip} />

      <div className="container-content pb-16">
        <div className="grid lg:grid-cols-4 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-3 space-y-8">
            {/* Timeline */}
            <TripTimeline
              trip={trip}
              onAddActivity={(day) => console.log("Add activity to day", day)}
              onAddTransport={() => console.log("Add transport")}
              onAddAccommodation={() => console.log("Add accommodation")}
            />

            {/* Route Map */}
            <TripMap trip={trip} />
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24">
              <TripSidebar trip={trip} />
            </div>
          </div>
        </div>
      </div>

      {/* Research Drawer */}
      <ResearchDrawer
        destination={trip.destinations[0]?.city}
        tripId={trip.id}
        open={false}
      />
    </div>
  );
}