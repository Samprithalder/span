import { DestinationCard } from "@/components/travel/DestinationCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import { MapPin, Filter, X, Loader2, Globe, Sun, Cloud, Snowflake, Mountain, TreePine, Waves, Building2, Utensils, Camera, Music, Coffee } from "lucide-react";
import { cn } from "@/lib/utils";

const REGIONS = [
  { value: "", label: "All Regions" },
  { value: "europe", label: "Europe" },
  { value: "asia", label: "Asia" },
  { value: "north-america", label: "North America" },
  { value: "south-america", label: "South America" },
  { value: "africa", label: "Africa" },
  { value: "oceania", label: "Oceania" },
  { value: "middle-east", label: "Middle East" },
];

const CLIMATES = [
  { value: "", label: "Any Climate" },
  { value: "tropical", label: "Tropical" },
  { value: "mediterranean", label: "Mediterranean" },
  { value: "temperate", label: "Temperate" },
  { value: "continental", label: "Continental" },
  { value: "arctic", label: "Arctic/Subarctic" },
  { value: "desert", label: "Desert" },
];

const VIBES = [
  { value: "cultural", label: "Cultural", icon: Building2 },
  { value: "foodie", label: "Foodie", icon: Utensils },
  { value: "nature", label: "Nature", icon: TreePine },
  { value: "beach", label: "Beach", icon: Waves },
  { value: "adventure", label: "Adventure", icon: Mountain },
  { value: "nightlife", label: "Nightlife", icon: Music },
  { value: "romantic", label: "Romantic", icon: Coffee },
  { value: "history", label: "History", icon: Camera },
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
    vibe: ["Cultural", "Foodie", "Romantic"],
    region: "europe",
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
    vibe: ["Cultural", "Foodie", "Nightlife"],
    region: "asia",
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
    vibe: ["Beach", "Cultural", "Nightlife"],
    region: "europe",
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
    vibe: ["Cultural", "Foodie", "Nightlife"],
    region: "north-america",
    href: "/explore?city=new-york",
  },
  {
    image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&q=80",
    city: "Rome",
    country: "Italy",
    description: "Ancient ruins, Renaissance art, and incredible pasta.",
    priceFrom: 750,
    duration: "4-6 days",
    climate: "Mediterranean",
    vibe: ["Cultural", "History", "Foodie"],
    region: "europe",
    href: "/explore?city=rome",
  },
  {
    image: "https://images.unsplash.com/photo-1508036145087-25f623d8d55c?w=800&q=80",
    city: "Bangkok",
    country: "Thailand",
    description: "Ornate temples, street food, and bustling markets.",
    priceFrom: 550,
    duration: "5-7 days",
    climate: "Tropical",
    vibe: ["Cultural", "Foodie", "Nightlife"],
    region: "asia",
    href: "/explore?city=bangkok",
  },
  {
    image: "https://images.unsplash.com/photo-1506929562872-bb421503ef21?w=800&q=80",
    city: "Sydney",
    country: "Australia",
    description: "Harbor views, iconic opera house, and beautiful beaches.",
    priceFrom: 1100,
    duration: "7-10 days",
    climate: "Temperate",
    vibe: ["Beach", "Nature", "Cultural"],
    region: "oceania",
    href: "/explore?city=sydney",
  },
  {
    image: "https://images.unsplash.com/photo-1516306580123-e6e52b1b9b6e?w=800&q=80",
    city: "Cape Town",
    country: "South Africa",
    description: "Table Mountain, vineyards, and stunning coastlines.",
    priceFrom: 800,
    duration: "7-10 days",
    climate: "Mediterranean",
    vibe: ["Nature", "Adventure", "Foodie"],
    region: "africa",
    href: "/explore?city=cape-town",
  },
  {
    image: "https://images.unsplash.com/photo-1518531933037-91b2f5f0594e?w=800&q=80",
    city: "Lisbon",
    country: "Portugal",
    description: "Seven hills, trams, pastel de nata, and Atlantic views.",
    priceFrom: 600,
    duration: "4-6 days",
    climate: "Mediterranean",
    vibe: ["Cultural", "Foodie", "Romantic"],
    region: "europe",
    href: "/explore?city=lisbon",
  },
  {
    image: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&q=80",
    city: "Dubai",
    country: "UAE",
    description: "Futuristic skyline, luxury shopping, and desert adventures.",
    priceFrom: 900,
    duration: "4-6 days",
    climate: "Desert",
    vibe: ["Modern", "Shopping", "Adventure"],
    region: "middle-east",
    href: "/explore?city=dubai",
  },
  {
    image: "https://images.unsplash.com/photo-1587474260584-13657452845b?w=800&q=80",
    city: "Mexico City",
    country: "Mexico",
    description: "Ancient pyramids, world-class museums, and incredible tacos.",
    priceFrom: 500,
    duration: "5-7 days",
    climate: "Temperate",
    vibe: ["Cultural", "Foodie", "History"],
    region: "north-america",
    href: "/explore?city=mexico-city",
  },
  {
    image: "https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?w=800&q=80",
    city: "Buenos Aires",
    country: "Argentina",
    description: "Tango, steak, European architecture, and passionate culture.",
    priceFrom: 700,
    duration: "5-7 days",
    climate: "Temperate",
    vibe: ["Cultural", "Foodie", "Nightlife"],
    region: "south-america",
    href: "/explore?city=buenos-aires",
  },
  {
    image: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=800&q=80",
    city: "Reykjavik",
    country: "Iceland",
    description: "Northern lights, geothermal spas, and dramatic landscapes.",
    priceFrom: 1000,
    duration: "4-7 days",
    climate: "Arctic",
    vibe: ["Nature", "Adventure", "Romantic"],
    region: "europe",
    href: "/explore?city=reykjavik",
  },
];

export default function ExplorePage() {
  return (
    <div className="min-h-screen bg-base">
      {/* Hero */}
      <section className="relative py-20 lg:py-32 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-surface to-base" />
        <div className="container-content relative">
          <Badge variant="demo" className="mb-6 inline-flex">
            <Globe className="h-3 w-3 mr-1" />
            Demo Mode — {DEMO_DESTINATIONS.length} curated destinations
          </Badge>
          <h1 className="font-display text-4xl lg:text-5xl font-bold text-text mb-4">
            Explore <span className="gradient-cool">destinations</span>
          </h1>
          <p className="text-lg text-text-muted max-w-2xl">
            Filter by region, climate, vibe, and budget to find your perfect match.
          </p>
        </div>
      </section>

      {/* Filters & Results */}
      <section className="py-12 lg:py-16">
        <div className="container-content">
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Filters Sidebar */}
            <aside className="lg:w-64 flex-shrink-0">
              <Card variant="default" className="sticky top-24">
                <div className="p-4 border-b border-border flex items-center justify-between">
                  <h3 className="font-semibold text-text">Filters</h3>
                  <Button variant="ghost" size="sm" className="text-text-muted">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="p-4 space-y-6">
                  {/* Search */}
                  <div>
                    <label className="label-base">Search</label>
                    <Input
                      placeholder="Search destinations..."
                      leftIcon={<MapPin className="h-4 w-4" />}
                    />
                  </div>

                  <Separator />

                  {/* Region */}
                  <div>
                    <label className="label-base">Region</label>
                    <Select triggerClassName="w-full">
                      <SelectTrigger>
                        <SelectValue placeholder="All Regions" />
                      </SelectTrigger>
                      <SelectContent>
                        {REGIONS.map((r) => (
                          <SelectItem key={r.value} value={r.value}>
                            {r.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Climate */}
                  <div>
                    <label className="label-base">Climate</label>
                    <Select triggerClassName="w-full">
                      <SelectTrigger>
                        <SelectValue placeholder="Any Climate" />
                      </SelectTrigger>
                      <SelectContent>
                        {CLIMATES.map((c) => (
                          <SelectItem key={c.value} value={c.value}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Vibes */}
                  <div>
                    <label className="label-base">Vibe</label>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {VIBES.map((vibe) => (
                        <Badge key={vibe.value} variant="default" className="cursor-pointer hover:border-accent-cool hover:text-accent-cool transition-colors">
                          <vibe.icon className="h-3 w-3 mr-1" />
                          {vibe.label}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <Separator />

                  {/* Budget */}
                  <div>
                    <label className="label-base">Max Budget (USD)</label>
                    <Input
                      type="number"
                      placeholder="Any"
                      step="100"
                    />
                  </div>
                </div>
              </Card>
            </aside>

            {/* Results Grid */}
            <div className="flex-1">
              <div className="flex items-center justify-between mb-6">
                <p className="text-text-muted">
                  <span className="font-medium text-text">{DEMO_DESTINATIONS.length}</span> destinations found
                </p>
                <div className="flex items-center gap-2">
                  <Select triggerClassName="w-40">
                    <SelectTrigger>
                      <SelectValue placeholder="Sort" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="popular">Most Popular</SelectItem>
                      <SelectItem value="price-low">Price: Low to High</SelectItem>
                      <SelectItem value="price-high">Price: High to Low</SelectItem>
                      <SelectItem value="name">Alphabetical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6" role="list" aria-label="Destinations">
                {DEMO_DESTINATIONS.map((dest) => (
                  <DestinationCard
                    key={dest.city}
                    {...dest}
                    isDemo={true}
                  />
                ))}
              </div>

              {/* Load More */}
              <div className="mt-10 text-center">
                <Button variant="secondary" size="lg">
                  <Loader2 className="h-4 w-4 mr-2" />
                  Load more destinations
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}