import { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Globe } from "@/components/travel/Globe";
import { DestinationCard } from "@/components/travel/DestinationCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { MapPin, Calendar, ArrowRight, Sparkles, Plane, Hotel, Coins, Search, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Plan trips visually",
  description: "Discover destinations, search flights and stays, convert currencies, research destinations, and build your trip timeline — all in one calm, cinematic interface.",
};

const FEATURES = [
  { icon: Plane, title: "Flight Search", desc: "Compare flights with times, prices, baggage, and deep links to book" },
  { icon: Hotel, title: "Stay Search", desc: "Find hotels, apartments, and unique stays with maps and filters" },
  { icon: Coins, title: "Currency Converter", desc: "Real-time rates with 30-day history and recent conversions" },
  { icon: Search, title: "Destination Research", desc: "Save articles, guides, and videos to your trip with source context" },
];

const DEMO_DESTINATIONS = [
  {
    image: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=800&q=80",
    city: "Paris",
    country: "France",
    description: "Iconic landmarks, world-class museums, and charming neighborhoods.",
    priceFrom: 850,
    duration: "5-7 days",
    climate: "Temperate",
    vibe: ["Romantic", "Cultural", "Foodie"],
    href: "/explore?city=paris",
  },
  {
    image: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&q=80",
    city: "Tokyo",
    country: "Japan",
    description: "Neon streets, ancient temples, and the world's best food scene.",
    priceFrom: 1200,
    duration: "7-10 days",
    climate: "Temperate",
    vibe: ["Modern", "Traditional", "Foodie"],
    href: "/explore?city=tokyo",
  },
  {
    image: "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=800&q=80",
    city: "Barcelona",
    country: "Spain",
    description: "Gaudi architecture, Mediterranean beaches, and vibrant nightlife.",
    priceFrom: 650,
    duration: "4-6 days",
    climate: "Mediterranean",
    vibe: ["Architecture", "Beach", "Nightlife"],
    href: "/explore?city=barcelona",
  },
  {
    image: "https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?w=800&q=80",
    city: "New York",
    country: "USA",
    description: "The city that never sleeps — museums, theater, and endless energy.",
    priceFrom: 950,
    duration: "5-7 days",
    climate: "Continental",
    vibe: ["Urban", "Cultural", "Shopping"],
    href: "/explore?city=new-york",
  },
];

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
        {/* Background Globe */}
        <div className="absolute inset-0 -z-10">
          <Globe
            trips={[
              {
                id: "demo-1",
                name: "Europe Tour",
                destinations: [
                  { city: "New York", coordinates: { lat: 40.7128, lng: -74.0060 } },
                  { city: "London", coordinates: { lat: 51.5074, lng: -0.1278 } },
                  { city: "Paris", coordinates: { lat: 48.8566, lng: 2.3522 } },
                  { city: "Rome", coordinates: { lat: 41.9028, lng: 12.4964 } },
                ],
              },
              {
                id: "demo-2",
                name: "Asia Adventure",
                destinations: [
                  { city: "Tokyo", coordinates: { lat: 35.6762, lng: 139.6503 } },
                  { city: "Seoul", coordinates: { lat: 37.5665, lng: 126.9780 } },
                  { city: "Bangkok", coordinates: { lat: 13.7563, lng: 100.5018 } },
                  { city: "Singapore", coordinates: { lat: 1.3521, lng: 103.8198 } },
                ],
              },
            ]}
            interactive={false}
            className="w-full h-full opacity-50"
          />
        </div>

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-base via-base/90 to-base" aria-hidden="true" />

        {/* Content */}
        <div className="container-content relative z-10 py-20 lg:py-32">
          <div className="max-w-4xl mx-auto text-center">
            <Badge variant="demo" className="mb-6 inline-flex">
              <Sparkles className="h-3 w-3 mr-1" />
              Demo Mode — All data is simulated
            </Badge>

            <h1 className="font-display text-5xl lg:text-7xl font-bold text-text mb-6 tracking-tight animate-slide-up stagger-1">
              Plan trips <span className="gradient-cool">visually</span>
            </h1>

            <p className="text-lg lg:text-xl text-text-muted mb-10 max-w-2xl mx-auto animate-slide-up stagger-2">
              Discover destinations, search flights and stays, convert currencies, research destinations, and build your trip timeline — all in one calm, cinematic interface.
            </p>

            {/* Quick Start Form */}
            <Card variant="glass" className="max-w-3xl mx-auto animate-slide-up stagger-3">
              <div className="p-6 lg:p-8">
                <h3 className="font-display text-xl font-semibold text-text mb-6">Start a new trip</h3>
                <form className="space-y-4 lg:space-y-0 lg:flex lg:items-end lg:gap-4" action="/trips/new" method="GET">
                  <div className="lg:flex-1">
                    <Input
                      label="Destination"
                      placeholder="Where to? (e.g., Paris, Tokyo)"
                      name="destination"
                      required
                      leftIcon={<MapPin className="h-4 w-4" />}
                    />
                  </div>
                  <div className="lg:flex-1">
                    <Input
                      label="Dates"
                      type="text"
                      placeholder="Select dates"
                      name="dates"
                      required
                      leftIcon={<Calendar className="h-4 w-4" />}
                    />
                  </div>
                  <Button type="submit" className="lg:w-auto lg:flex-shrink-0" size="lg">
                    <span>Start Planning</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </form>
              </div>
            </Card>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 animate-bounce">
          <ChevronRight className="h-8 w-8 text-text-muted rotate-90" />
        </div>
      </section>

      {/* Features */}
      <section className="py-20 lg:py-32 bg-surface border-y border-border">
        <div className="container-content">
          <div className="text-center mb-16">
            <h2 className="font-display text-3xl lg:text-4xl font-bold text-text mb-4">
              Everything you need to <span className="gradient-warm">plan</span>
            </h2>
            <p className="text-text-muted max-w-2xl mx-auto">
              From inspiration to itinerary — Span connects every step of your journey.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map((feature, index) => (
              <Card key={feature.title} variant="default" className="group animate-slide-up" style={{ animationDelay: `${index * 100}ms` }}>
                <div className="p-6">
                  <div className="w-12 h-12 rounded-xl bg-accent-cool/10 flex items-center justify-center mb-4 group-hover:bg-accent-cool/20 transition-colors">
                    <feature.icon className="h-6 w-6 text-accent-cool" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-text mb-2">{feature.title}</h3>
                  <p className="text-text-muted text-sm">{feature.desc}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Destinations */}
      <section className="py-20 lg:py-32">
        <div className="container-content">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h2 className="font-display text-3xl lg:text-4xl font-bold text-text mb-2">
                Popular destinations
              </h2>
              <p className="text-text-muted">Curated picks to spark your next adventure</p>
            </div>
            <Link href="/explore">
              <Button variant="secondary">
                View all destinations
                <ChevronRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {DEMO_DESTINATIONS.map((dest, index) => (
              <DestinationCard
                key={dest.city}
                {...dest}
                isDemo={true}
              />
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 lg:py-32 bg-surface border-y border-border">
        <div className="container-content text-center">
          <div className="max-w-2xl mx-auto">
            <h2 className="font-display text-3xl lg:text-4xl font-bold text-text mb-4">
              Ready to plan your next trip?
            </h2>
            <p className="text-text-muted mb-8">
              Start with a destination and dates. We'll help you find flights, stays, and build a beautiful timeline.
            </p>
            <Link href="/trips/new">
              <Button size="lg" variant="primary" className="w-full sm:w-auto">
                <MapPin className="h-5 w-5 mr-2" />
                Create Your First Trip
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}