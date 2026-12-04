"use client";

import { useState, useCallback } from "react";
import { cn, formatRelativeTime } from "@/lib/utils";
import {
  Search,
  Loader2,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  FileText,
  BookOpen,
  MessageSquare,
  PlayCircle,
  ShieldCheck,
  PenTool,
  Star,
  Clock,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { ResearchResult, ResearchSearchParams, RESEARCH_TYPE_LABELS, RESEARCH_TYPE_ICONS } from "@/lib/domain/research";
import { getResearchProvider } from "@/lib/demo/research";

const TYPE_ICONS = {
  article: FileText,
  guide: BookOpen,
  forum: MessageSquare,
  video: PlayCircle,
  official: ShieldCheck,
  blog: PenTool,
  review: Star,
};

interface ResearchDrawerProps {
  destination?: string;
  onSave?: (result: ResearchResult, tripId?: string) => void;
  tripId?: string;
  open?: boolean;
  onClose?: () => void;
}

export function ResearchDrawer({
  destination,
  onSave,
  tripId,
  open = true,
  onClose,
}: ResearchDrawerProps) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<ResearchSearchParams["type"]>("all");
  const [results, setResults] = useState<ResearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const provider = getResearchProvider();

  const search = useCallback(async () => {
    if (!query.trim() && !destination) return;

    setLoading(true);
    setError(null);

    try {
      const searchResult = await provider.search({
        query: query || destination || "",
        destination,
        type,
        limit: 20,
      });
      setResults(searchResult.results);
      setSavedIds(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
      // Fallback to demo
      try {
        const { demoResearchProvider } = await import("@/lib/demo/research");
        const searchResult = await demoResearchProvider.search({
          query: query || destination || "",
          destination,
          type,
          limit: 20,
        });
        setResults(searchResult.results);
      } catch {
        setResults([]);
      }
    } finally {
      setLoading(false);
    }
  }, [query, destination, type, provider]);

  const handleSave = async (result: ResearchResult) => {
    if (onSave) {
      await onSave(result, tripId);
      setSavedIds((prev) => new Set(prev).add(result.id));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      search();
    }
  };

  // Auto-search on mount
  if (open) {
    search();
  }

  const TYPE_COLORS: Record<ResearchResult["type"], string> = {
    article: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    guide: "bg-green-500/20 text-green-400 border-green-500/30",
    forum: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    video: "bg-red-500/20 text-red-400 border-red-500/30",
    official: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    blog: "bg-amber-500/20 text-amber-400 border-amber-500/30",
    review: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[600] flex flex-col" role="dialog" aria-label="Travel research">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 bottom-0 w-full max-w-2xl bg-surface border-l border-border flex flex-col animate-slide-in-right overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-border flex items-center justify-between sticky top-0 bg-surface/95 backdrop-blur z-10">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-xl font-semibold text-text">Research</h2>
            {destination && (
              <Badge variant="default" size="sm">
                {destination}
              </Badge>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close research drawer">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </Button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-border">
          <div className="flex gap-2 mb-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={destination ? "Refine search..." : "Search for travel info..."}
                className="input-base pl-10"
                autoFocus
              />
            </div>
            <Button variant="secondary" onClick={search} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
            </Button>
          </div>
          <Select value={type} onValueChange={(v) => setType(v as ResearchSearchParams["type"])} triggerClassName="w-full sm:w-48">
            <SelectTrigger>
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {(
                ["article", "guide", "forum", "video", "official", "blog", "review"] as const
              ).map((t) => {
                const Icon = TYPE_ICONS[t];
                return (
                  <SelectItem key={t} value={t}>
                    <span className="flex items-center gap-2">
                      <Icon className="h-4 w-4" />
                      {RESEARCH_TYPE_LABELS[t]}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-4">
          {error && (
            <div className="mb-4 p-3 bg-error/10 border border-error/30 rounded-lg text-error text-sm flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}

          {loading && results.length === 0 ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-accent-cool" />
            </div>
          ) : results.length === 0 ? (
            <div className="text-center py-12">
              <Search className="h-12 w-12 mx-auto text-text-muted/50 mb-4" />
              <h3 className="font-medium text-text mb-2">No results found</h3>
              <p className="text-text-muted text-sm">
                Try adjusting your search or filters
              </p>
            </div>
          ) : (
            <div className="space-y-3" role="list" aria-label="Research results">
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

        {/* Footer */}
        <div className="p-4 border-t border-border bg-surface/95 backdrop-blur">
          <p className="text-xs text-text-muted text-center">
            Results are not verified. Always cross-check with official sources.
          </p>
        </div>
      </div>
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
  const Icon = TYPE_ICONS[result.type];

  return (
    <Card variant="interactive" className="overflow-hidden">
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center",
              TYPE_COLORS[result.type]
            )}
          >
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
                  {saved ? (
                    <BookmarkCheck className="h-5 w-5 text-accent-warm fill-current" />
                  ) : (
                    <Bookmark className="h-5 w-5" />
                  )}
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
              {result.isVerified && (
                <Badge variant="success" size="sm">Verified</Badge>
              )}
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
                  {result.imageUrl && (
                    <div className="ml-auto">
                      <img
                        src={result.imageUrl}
                        alt=""
                        className="w-24 h-16 object-cover rounded-lg"
                        loading="lazy"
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

const TYPE_COLORS: Record<ResearchResult["type"], string> = {
  article: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  guide: "bg-green-500/20 text-green-400 border-green-500/30",
  forum: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  video: "bg-red-500/20 text-red-400 border-red-500/30",
  official: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  blog: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  review: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
};