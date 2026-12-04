import { Calendar, Clock, Download, Map, MapPin, Settings, Share2 } from "lucide-react";
import type { Metadata } from "next";
import { CurrencyConverter } from "@/components/travel/CurrencyConverter";
import { Globe } from "@/components/travel/Globe";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Trip } from "@/lib/domain/trip";
import { formatDate, } from "@/lib/utils";
import { TripClient } from "./TripClient";

interface TripPageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: TripPageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: "Trip Details — Span",
    description: "View your trip details",
    robots: "noindex, nofollow",
  };
}

function _TripHeader({ trip }: { trip: Trip }) {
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

function _TripMap({ trip }: { trip: Trip }) {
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

function _TripSidebar({ trip }: { trip: Trip }) {
  const _totalTransport = trip.transport.length;
  const _totalStays = trip.accommodations.length;
  const _totalActivities = trip.activities.length;
  const _totalResearch = trip.research.length;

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
            <StatCard icon={Calendar} label="Transport" value={trip.transport.length} />
            <StatCard icon={Clock} label="Activities" value={trip.activities.length} />
            <StatCard icon={MapPin} label="Research" value={trip.research.length} />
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
  return <TripClient tripId={id} />;
}