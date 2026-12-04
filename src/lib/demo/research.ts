import type { ResearchProvider, ResearchResult, ResearchSearchParams, ResearchSearchResult } from "@/lib/domain/research";

const DEMO_RESEARCH: Record<string, ResearchResult[]> = {
  paris: [
    {
      id: "res-paris-1",
      title: "The Perfect 3 Days in Paris: A Local's Guide",
      url: "https://example.com/paris-3-days-guide",
      source: "Condé Nast Traveler",
      domain: "cntraveler.com",
      snippet: "Skip the lines at the Louvre, find the best croissant in the Marais, and discover hidden courtyards only locals know. Our curated 3-day itinerary balances icons with secrets.",
      type: "guide",
      publishedAt: "2026-11-15T10:00:00Z",
      retrievedAt: new Date().toISOString(),
      imageUrl: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=800&q=80",
      author: "Sophie Martin",
      readingTime: 8,
      isVerified: true,
      confidence: 0.95,
    },
    {
      id: "res-paris-2",
      title: "Paris Metro Guide 2026: Tickets, Lines & Tips",
      url: "https://example.com/paris-metro-guide",
      source: "The Paris Pass Blog",
      domain: "parispass.com",
      snippet: "Navigate the Métro like a pro with our updated guide covering Navigo passes, airport connections, accessibility, and late-night Noctilien buses.",
      type: "article",
      publishedAt: "2026-10-20T14:00:00Z",
      retrievedAt: new Date().toISOString(),
      imageUrl: "https://images.unsplash.com/photo-1578301978683-900a6c58e5c8?w=800&q=80",
      readingTime: 5,
      isVerified: true,
      confidence: 0.9,
    },
    {
      id: "res-paris-3",
      title: "Best Bistros in the 11th Arrondissement",
      url: "https://example.com/paris-11th-bistros",
      source: "Bon Appétit",
      domain: "bonappetit.com",
      snippet: "From classic steak-frites to natural wine bars, the 11th arrondissement is Paris's most exciting food neighborhood right now. Our picks for every budget.",
      type: "article",
      publishedAt: "2026-11-01T09:00:00Z",
      retrievedAt: new Date().toISOString(),
      imageUrl: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&q=80",
      author: "Marie Dupont",
      readingTime: 6,
      isVerified: false,
      confidence: 0.8,
    },
    {
      id: "res-paris-4",
      title: "Day Trip to Versailles: Complete Guide",
      url: "https://example.com/versailles-day-trip",
      source: "Rick Steves Europe",
      domain: "ricksteves.com",
      snippet: "How to get there, which ticket to buy, garden vs palace priority, and the secret groves most tourists miss. Updated for 2026 schedules.",
      type: "guide",
      publishedAt: "2026-09-10T12:00:00Z",
      retrievedAt: new Date().toISOString(),
      imageUrl: "https://images.unsplash.com/photo-1595883285425-9d4288c6a5d1?w=800&q=80",
      readingTime: 7,
      isVerified: true,
      confidence: 0.92,
    },
    {
      id: "res-paris-5",
      title: "Paris Coffee Shop Map: Specialty Cafés by Neighborhood",
      url: "https://example.com/paris-coffee-map",
      source: "European Coffee Trip",
      domain: "europeancoffeetrip.com",
      snippet: "Interactive map of 120+ specialty coffee shops in Paris. Filter by roaster, brew method, wifi quality, and pastry selection.",
      type: "article",
      publishedAt: "2026-11-20T11:00:00Z",
      retrievedAt: new Date().toISOString(),
      imageUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=800&q=80",
      readingTime: 4,
      isVerified: false,
      confidence: 0.75,
    },
  ],
  london: [
    {
      id: "res-london-1",
      title: "London in 4 Days: First-Timer's Perfect Itinerary",
      url: "https://example.com/london-4-days",
      source: "Time Out London",
      domain: "timeout.com",
      snippet: "From Westminster to Shoreditch, this 4-day plan hits all the icons while leaving room for the city's best markets, pubs, and viewpoints.",
      type: "guide",
      publishedAt: "2026-11-10T10:00:00Z",
      retrievedAt: new Date().toISOString(),
      imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&q=80",
      readingTime: 10,
      isVerified: true,
      confidence: 0.95,
    },
    {
      id: "res-london-2",
      title: "Oyster vs Contactless: London Transport Guide 2026",
      url: "https://example.com/london-transport-guide",
      source: "Transport for London",
      domain: "tfl.gov.uk",
      snippet: "Official guide to paying for travel in London. Daily caps, weekly capping, Heathrow/Express, and the new Elizabeth line fares.",
      type: "official",
      publishedAt: "2026-01-01T00:00:00Z",
      retrievedAt: new Date().toISOString(),
      readingTime: 5,
      isVerified: true,
      confidence: 1.0,
    },
    {
      id: "res-london-3",
      title: "Best Sunday Roasts in London 2026",
      url: "https://example.com/london-sunday-roasts",
      source: "The Guardian",
      domain: "theguardian.com",
      snippet: "Our critics visited 40 pubs across London to find the ultimate Sunday roast. Crispy potatoes, proper gravy, and Yorkshire puddings rated.",
      type: "review",
      publishedAt: "2026-11-17T12:00:00Z",
      retrievedAt: new Date().toISOString(),
      imageUrl: "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&q=80",
      author: "Jay Rayner",
      readingTime: 8,
      isVerified: false,
      confidence: 0.85,
    },
    {
      id: "res-london-4",
      title: "Hidden London: 10 Secret Spots Tourists Miss",
      url: "https://example.com/hidden-london",
      source: "Secret London",
      domain: "secretldn.com",
      snippet: "From the Roman amphitheater under Guildhall to the rope walk in Wapping, discover London's best-kept secrets.",
      type: "article",
      publishedAt: "2026-10-25T09:00:00Z",
      retrievedAt: new Date().toISOString(),
      readingTime: 6,
      isVerified: false,
      confidence: 0.7,
    },
    {
      id: "res-london-5",
      title: "West End Theatre Guide: What to Book Now",
      url: "https://example.com/london-west-end",
      source: "Official London Theatre",
      domain: "officiallondontheatre.com",
      snippet: "Current shows, booking windows, TKTS booth tips, and the best seats for each theatre. Updated weekly.",
      type: "official",
      publishedAt: "2026-12-01T00:00:00Z",
      retrievedAt: new Date().toISOString(),
      readingTime: 4,
      isVerified: true,
      confidence: 0.98,
    },
  ],
  tokyo: [
    {
      id: "res-tokyo-1",
      title: "Tokyo Neighborhood Guide: Where to Stay, Eat & Explore",
      url: "https://example.com/tokyo-neighborhoods",
      source: "Japan Guide",
      domain: "japan-guide.com",
      snippet: "Shinjuku, Shibuya, Ginza, Asakusa, Shimokitazawa, Nakameguro — our comprehensive guide to 15 Tokyo neighborhoods with maps and recommendations.",
      type: "guide",
      publishedAt: "2026-11-05T10:00:00Z",
      retrievedAt: new Date().toISOString(),
      imageUrl: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&q=80",
      readingTime: 12,
      isVerified: true,
      confidence: 0.95,
    },
    {
      id: "res-tokyo-2",
      title: "Suica vs Pasmo vs ICOCA: Tokyo Transport Cards Explained",
      url: "https://example.com/tokyo-transport-cards",
      source: "Tokyo Cheapo",
      domain: "tokyocheapo.com",
      snippet: "Which IC card to buy, where to get it, how to use it on trains, buses, and convenience stores. Plus mobile Suica setup for iPhone/Android.",
      type: "article",
      publishedAt: "2026-10-15T10:00:00Z",
      retrievedAt: new Date().toISOString(),
      readingTime: 7,
      isVerified: false,
      confidence: 0.85,
    },
    {
      id: "res-tokyo-3",
      title: "Michelin-Star Ramen in Tokyo: Complete List 2026",
      url: "https://example.com/tokyo-michelin-ramen",
      source: "Michelin Guide",
      domain: "guide.michelin.com",
      snippet: "All 24 Michelin-starred ramen shops in Tokyo, from Nakiryu to Tsuta. Prices, locations, queue times, and vegetarian options.",
      type: "official",
      publishedAt: "2026-11-01T00:00:00Z",
      retrievedAt: new Date().toISOString(),
      readingTime: 5,
      isVerified: true,
      confidence: 1.0,
    },
    {
      id: "res-tokyo-4",
      title: "TeamLab Planets vs TeamLab Borderless: Which to Visit?",
      url: "https://example.com/teamlab-comparison",
      source: "Voyapon",
      domain: "voyapon.com",
      snippet: "Side-by-side comparison of Tokyo's two immersive digital art museums. Ticket booking, best times, photo tips, and accessibility.",
      type: "article",
      publishedAt: "2026-10-20T10:00:00Z",
      retrievedAt: new Date().toISOString(),
      readingTime: 6,
      isVerified: false,
      confidence: 0.8,
    },
    {
      id: "res-tokyo-5",
      title: "Day Trip to Hakone: Onsen, Views & the Romancecar",
      url: "https://example.com/hakone-day-trip",
      source: "Japan Travel",
      domain: "japantravel.com",
      snippet: "Complete guide to Hakone from Tokyo: Romancecar tickets, Hakone Free Pass, onsen etiquette, pirate ship schedule, and Mount Fuji views.",
      type: "guide",
      publishedAt: "2026-09-28T10:00:00Z",
      retrievedAt: new Date().toISOString(),
      imageUrl: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=800&q=80",
      readingTime: 8,
      isVerified: false,
      confidence: 0.82,
    },
  ],
  default: [
    {
      id: "res-general-1",
      title: "How to Plan a Multi-City Trip Without Losing Your Mind",
      url: "https://example.com/multi-city-planning",
      source: "National Geographic Traveler",
      domain: "natgeotravel.com",
      snippet: "A step-by-step framework for planning complex itineraries: routing, pacing, booking windows, and the tools pros use.",
      type: "guide",
      publishedAt: "2026-10-01T10:00:00Z",
      retrievedAt: new Date().toISOString(),
      readingTime: 10,
      isVerified: true,
      confidence: 0.9,
    },
    {
      id: "res-general-2",
      title: "Travel Insurance: What's Actually Covered (And What's Not)",
      url: "https://example.com/travel-insurance-guide",
      source: "Consumer Reports",
      domain: "consumerreports.org",
      snippet: "Medical evacuation, trip cancellation, baggage delay, pre-existing conditions — we read the fine print so you don't have to.",
      type: "article",
      publishedAt: "2026-09-15T10:00:00Z",
      retrievedAt: new Date().toISOString(),
      readingTime: 8,
      isVerified: true,
      confidence: 0.95,
    },
    {
      id: "res-general-3",
      title: "Packing Light for 2 Weeks: The Capsule Wardrobe Method",
      url: "https://example.com/capsule-packing",
      source: "Unpacked",
      domain: "unpacked.life",
      snippet: "Fit 14 days in a carry-on. Color palette, fabric choices, layering system, and the 3-2-1 rule for shoes, bottoms, tops.",
      type: "guide",
      publishedAt: "2026-11-12T10:00:00Z",
      retrievedAt: new Date().toISOString(),
      imageUrl: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=800&q=80",
      readingTime: 6,
      isVerified: false,
      confidence: 0.8,
    },
    {
      id: "res-general-4",
      title: "Jet Lag Protocol: Science-Backed Strategies That Work",
      url: "https://example.com/jet-lag-protocol",
      source: "Huberman Lab",
      domain: "hubermanlab.com",
      snippet: "Light exposure timing, melatonin dosing, caffeine windows, temperature manipulation, and the 2-day pre-adjustment method.",
      type: "article",
      publishedAt: "2026-08-20T10:00:00Z",
      retrievedAt: new Date().toISOString(),
      readingTime: 12,
      isVerified: true,
      confidence: 0.98,
    },
    {
      id: "res-general-5",
      title: "Best Travel Apps 2026: Offline Maps, Translation, Currency & More",
      url: "https://example.com/best-travel-apps",
      source: "The Verge",
      domain: "theverge.com",
      snippet: "Tested 50+ apps across iOS/Android. Winners for offline navigation, real-time translation, currency conversion, flight tracking, and trip organization.",
      type: "review",
      publishedAt: "2026-11-25T10:00:00Z",
      retrievedAt: new Date().toISOString(),
      readingTime: 7,
      isVerified: false,
      confidence: 0.85,
    },
  ],
};

export const demoResearchProvider: ResearchProvider = {
  async search(params: ResearchSearchParams): Promise<ResearchSearchResult> {
    await new Promise((resolve) => setTimeout(resolve, 300 + Math.random() * 400));

    const destinationKey = params.destination?.toLowerCase() || "default";
    let results = DEMO_RESEARCH[destinationKey] || DEMO_RESEARCH['default']!;

    // Filter by type
    if (params.type !== "all") {
      results = results.filter((r) => r.type === params.type);
    }

    // Filter by query (simple text search)
    if (params.query) {
      const query = params.query.toLowerCase();
      results = results.filter(
        (r) =>
          r.title.toLowerCase().includes(query) ||
          r.snippet.toLowerCase().includes(query) ||
          r.source.toLowerCase().includes(query)
      );
    }

    // Sort by confidence and recency
    results.sort((a, b) => {
      const aScore = a.confidence * (a.isVerified ? 1.2 : 1);
      const bScore = b.confidence * (b.isVerified ? 1.2 : 1);
      return bScore - aScore;
    });

    // Limit
    results = results.slice(0, params.limit);

    return {
      results,
      searchId: `search-${Date.now()}`,
      searchedAt: new Date().toISOString(),
      params,
      totalResults: results.length,
    };
  },

  async getById(id: string): Promise<ResearchResult | null> {
    for (const results of Object.values(DEMO_RESEARCH)) {
      const found = results.find((r) => r.id === id);
      if (found) return found;
    }
    return null;
  },
};

export function getResearchProvider(): ResearchProvider {
  // For now, always return demo
  return demoResearchProvider;
}