"use client";

import { Bookmark, BookmarkCheck, BookOpen, ChevronDown, ChevronUp, Clock, ExternalLink, FileText, Globe, Loader2, MessageSquare, PenTool, PlayCircle, Search, ShieldCheck, Sparkles, Star } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { RESEARCH_TYPE_LABELS, type ResearchResult, type ResearchSearchParams } from "@/lib/domain/research";
import { getResearchProvider } from "@/lib/providers/factory";
import { cn, formatRelativeTime } from "@/lib/utils";

const RESEARCH_TYPES = [
  { value: "all", label: "All", icon: Sparkles },
  { value: "article", label: "Articles", icon: FileText },
  { value: "guide", label: "Guides", icon: BookOpen },
  { value: "forum", label: "Forums", icon: MessageSquare },
  { value: "video", label: "Videos", icon: PlayCircle },
  { value: "official", label: "Official", icon: ShieldCheck },
  { value: "blog", label: "Blogs", icon: PenTool },
  { value: "review", label: "Reviews", icon: Star },
] as const;

const POPULAR_DESTINATIONS = [
  "Paris", "Tokyo", "London", "New York", "Barcelona", "Rome",
  "Amsterdam", "Berlin", "Lisbon", "Copenhagen", "Bangkok", "Sydney",
  "Dubai", "Singapore", "Mexico City", "Buenos Aires", "Reykjavik", "Cape Town",
];

export default function ResearchPage() {
  const [query, setQuery] = useState("");
  const [destination, setDestination] = useState("");
  const [type, setType] = useState<ResearchSearchParams["type"]>("all");
  const [results, setResults] = useState<ResearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);

  const provider = getResearchProvider();

  const search = useCallback(async () => {
    const searchQuery = query.trim() || destination;
    if (!searchQuery) return;

    setLoading(true);
    setError(null);

    try {
      const searchResult = await provider.search({
        query: searchQuery,
        destination: destination || undefined,
        type,
        limit: 20,
      });
      setResults(searchResult.results);
      setSavedIds(new Set());

      // Add to history
      setSearchHistory((prev) => [
        searchQuery,
        ...prev.filter((q) => q !== searchQuery),
      ].slice(0, 10));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [query, destination, type, provider]);

  const handleSave = (result: ResearchResult) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(result.id)) next.delete(result.id);
      else next.add(result.id);
      return next;
    });
  };

  const handleDestinationClick = (dest: string) => {
    setDestination(dest);
    setQuery("");
  };

  const _TYPE_COLORS: Record<ResearchResult["type"], string> = {
    article: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    guide: "bg-green-500/20 text-green-400 border-green-500/30",
    forum: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    video: "bg-red-500/20 text-red-400 border-red-500/30",
    official: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    blog: "bg-amber-500/20 text-amber-400 border-amber-500/30",
    review: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  };

  const _TYPE_ICONS = {
    article: FileText,
    guide: BookOpen,
    forum: MessageSquare,
    video: PlayCircle,
    official: ShieldCheck,
    blog: PenTool,
    review: Star,
  };

  // Load history on mount
  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem("span-research-history") || "[]");
    setSearchHistory(saved);
  }, []);

  return (
    <div className="min-h-screen bg-base">
      {/* Hero */}
      <section className="relative py-12 lg:py-16 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-surface to-base" />
        <div className="container-content relative">
          <Badge variant="demo" className="mb-4 inline-flex">
            <Globe className="h-3 w-3 mr-1" />
            Demo Mode — Curated travel content
          </Badge>
          <h1 className="font-display text-3xl lg:text-4xl font-bold text-text mb-2">
            Destination <span className="gradient-cool">research</span>
          </h1>
          <p className="text-text-muted max-w-2xl">
            Find guides, articles, videos, and official info. Save useful findings to your trip with source context.
          </p>
        </div>
      </section>

      {/* Search & Results */}
      <section className="py-8 lg:py-12">
        <div className="container-content">
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Search Sidebar */}
            <aside className="lg:w-80 flex-shrink-0">
              <Card variant="default" className="sticky top-24">
                <div className="p-4 space-y-4">
                  <h3 className="font-semibold text-text">Search Research</h3>

                  <div>
                    <label className="label-base">Destination</label>
                    <Input
                      placeholder="City or country (optional)"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      leftIcon={<Globe className="h-4 w-4" />}
                    />
                  </div>

                  <div>
                    <label className="label-base">Search Query</label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && search()}
                        placeholder="e.g., best coffee shops, visa requirements"
                        className="input-base pl-10"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label-base">Content Type</label>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {RESEARCH_TYPES.map((t) => (
                        <Badge
                          key={t.value}
                          variant={type === t.value ? "default" : "default"}
                          className={cn(
                            "cursor-pointer transition-colors",
                            type === t.value
                              ? "border-accent-cool text-accent-cool bg-accent-cool/10"
                              : "hover:border-accent-cool"
                          )}
                          onClick={() => setType(t.value)}
                        >
                          <t.icon className="h-3 w-3 mr-1" />
                          {t.label}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <Button className="w-full" onClick={search} disabled={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Searching...
                      </>
                    ) : (
                      "Search"
                    )}
                  </Button>

                  {/* Popular Destinations */}
                  <div className="border-t border-border pt-4">
                    <h4 className="font-medium text-text mb-3">Popular Destinations</h4>
                    <div className="flex flex-wrap gap-2">
                      {POPULAR_DESTINATIONS.map((dest) => (
                        <Badge
                          key={dest}
                          variant="default"
                          className="cursor-pointer hover:border-accent-cool hover:text-accent-cool transition-colors"
                          onClick={() => handleDestinationClick(dest)}
                        >
                          {dest}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Search History */}
                  {searchHistory.length > 0 && (
                    <div className="border-t border-border pt-4">
                      <h4 className="font-medium text-text mb-3">Recent Searches</h4>
                      <div className="flex flex-wrap gap-2">
                        {searchHistory.slice(0, 5).map((q) => (
                          <Badge
                            key={q}
                            variant="default"
                            className="cursor-pointer hover:border-accent-cool hover:text-accent-cool transition-colors line-clamp-1 max-w-[120px]"
                            onClick={() => {
                              setQuery(q);
                              setDestination("");
                            }}
                          >
                            {q}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            </aside>

            {/* Results */}
            <div className="flex-1 min-w-0">
              {/* Results Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-semibold text-text">
                    {results.length > 0 ? `${results.length} results` : "Search for travel info"}
                  </h2>
                  {destination && (
                    <p className="text-sm text-text-muted">Destination: {destination}</p>
                  )}
                  {query && (
                    <p className="text-sm text-text-muted">Query: "{query}"</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={type === "all" ? "default" : "default"}>
                    {RESEARCH_TYPES.find((t) => t.value === type)?.label || "All Types"}
                  </Badge>
                </div>
              </div>

              {/* Error State */}
              {error && (
                <Card variant="default" className="mb-6 border-error/30 bg-error/10">
                  <div className="p-4 flex items-center gap-3">
                    <span className="h-5 w-5 text-error" />
                    <div>
                      <p className="font-medium text-error">Search failed</p>
                      <p className="text-sm text-text-muted">{error}</p>
                    </div>
                  </div>
                </Card>
              )}

              {/* Loading State */}
              {loading && results.length === 0 && (
                <div className="space-y-4" role="status" aria-label="Loading research">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Card key={i} variant="default" className="animate-pulse">
                      <div className="p-4 space-y-3">
                        <div className="h-4 w-1/4 bg-surface-elevated rounded" />
                        <div className="h-4 w-1/2 bg-surface-elevated rounded" />
                        <div className="h-3 w-full bg-surface-elevated rounded" />
                        <div className="h-3 w-3/4 bg-surface-elevated rounded" />
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              {/* Empty State */}
              {!loading && results.length === 0 && !query && !destination && (
                <Card variant="default" className="text-center py-16">
                  <Search className="h-16 w-16 mx-auto text-text-muted/50 mb-4" />
                  <h3 className="font-medium text-text mb-2">Start your research</h3>
                  <p className="text-text-muted mb-6">
                    Enter a destination, search query, or pick a popular destination above
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {POPULAR_DESTINATIONS.slice(0, 6).map((dest) => (
                      <Badge
                        key={dest}
                        variant="default"
                        className="cursor-pointer hover:border-accent-cool hover:text-accent-cool transition-colors"
                        onClick={() => handleDestinationClick(dest)}
                      >
                        {dest}
                      </Badge>
                    ))}
                  </div>
                </Card>
              )}

              {/* No Results */}
              {!loading && results.length === 0 && (query || destination) && (
                <Card variant="default" className="text-center py-12">
                  <Search className="h-12 w-12 mx-auto text-text-muted mb-4" />
                  <h3 className="font-medium text-text mb-2">No results found</h3>
                  <p className="text-text-muted mb-4">Try adjusting your search or filters</p>
                </Card>
              )}

              {/* Results */}
              {results.length > 0 && (
                <div className="space-y-4" role="list" aria-label="Research results">
                  {results.map((result) => (
                    <ResearchResultCard
                      key={result.id}
                      result={result}
                      saved={savedIds.has(result.id)}
                      onSave={() => handleSave(result)}
                      onToggleExpand={() =>
                        setExpandedId(expandedId === result.id ? null : result.id)
                      }
                      expanded={expandedId === result.id}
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

function ResearchResultCard({
  result,
  saved,
  onSave,
  onToggleExpand,
  expanded,
}: {
  result: ResearchResult;
  saved: boolean;
  onSave: () => void;
  onToggleExpand: () => void;
  expanded: boolean;
}) {
  const [imageError, setImageError] = useState(false);
  const TYPE_COLORS: Record<ResearchResult["type"], string> = {
    article: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    guide: "bg-green-500/20 text-green-400 border-green-500/30",
    forum: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    video: "bg-red-500/20 text-red-400 border-red-500/30",
    official: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    blog: "bg-amber-500/20 text-amber-400 border-amber-500/30",
    review: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  };

  const TYPE_ICONS = {
    article: FileText,
    guide: BookOpen,
    forum: MessageSquare,
    video: PlayCircle,
    official: ShieldCheck,
    blog: PenTool,
    review: Star,
  };

  const Icon = TYPE_ICONS[result.type];

  return (
    <Card variant="interactive" className="overflow-hidden">
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className={cn("flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center", TYPE_COLORS[result.type])}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-medium text-text line-clamp-2">{result.title}</h4>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onSave}
                  disabled={saved}
                  aria-label={saved ? "Saved to trip" : "Save to trip"}
                  aria-pressed={saved}
                >
                  {saved ? <BookmarkCheck className="h-5 w-5 text-accent-warm fill-current" /> : <Bookmark className="h-5 w-5" />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onToggleExpand}
                  aria-label={expanded ? "Show less" : "Show more"}
                  aria-expanded={expanded}
                >
                  {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-text-muted">
              <Badge variant="default" size="sm" className={TYPE_COLORS[result.type]}>
                {RESEARCH_TYPE_LABELS[result.type]}
              </Badge>
              <span className="flex items-center gap-1">
                <ExternalLink className="h-3 w-3" />
                {result.domain}
              </span>
              {result.author && (
                <span className="flex items-center gap-1">
                  <PenTool className="h-3 w-3" />
                  {result.author}
                </span>
              )}
              {result.readingTime && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {result.readingTime} min read
                </span>
              )}
              <span>{formatRelativeTime(result.retrievedAt)}</span>
              {result.isVerified && <Badge variant="success" size="sm">Verified</Badge>}
            </div>

            {result.snippet && (
              <p className="mt-3 text-sm text-text-muted line-clamp-3">{result.snippet}</p>
            )}

            {/* Expanded Content */}
            {expanded && (
              <div className="mt-4 pt-4 border-t border-border animate-slide-down space-y-2">
                <div className="flex items-center gap-2">
                  <a
                    href={result.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-sm text-accent-cool hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open source
                  </a>
                  {result.imageUrl && !imageError && (
                    <div className="ml-auto">
                      <img
                        src={result.imageUrl}
                        alt=""
                        className="w-24 h-16 object-cover rounded-lg"
                        loading="lazy"
                        onError={() => setImageError(true)}
                      />
                    </div>
                  )}
                </div>
                {result.publishedAt && (
                  <p className="text-xs text-text-muted">
                    Published: {new Date(result.publishedAt).toLocaleDateString()}
                  </p>
                )}
                <div className="flex items-center gap-2 text-xs text-text-muted">
                  <span>Confidence: {Math.round(result.confidence * 100)}%</span>
                  <div className="w-24 h-1.5 bg-surface-elevated rounded-full overflow-hidden">
                    <div
                      className="h-full bg-accent-cool"
                      style={{ width: `${result.confidence * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}