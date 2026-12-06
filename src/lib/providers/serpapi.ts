import { z } from "zod";
import type { ResearchProvider, ResearchResult, ResearchSearchParams, ResearchSearchResult } from "@/lib/domain/research";

// ============================================================================
// SerpApi Response Schemas (Zod validation)
// ============================================================================

const SerpApiThumbnailSchema = z.object({
  uri: z.string().url().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
}).optional();

const SerpApiRichSnippetSchema = z.object({
  top: z.object({
    extensions: z.array(z.string()).optional(),
  }).optional(),
  bottom: z.object({
    extensions: z.array(z.string()).optional(),
  }).optional(),
}).optional();

const SerpApiSitelinksSchema = z.object({
  expanded: z.array(z.object({
    title: z.string(),
    link: z.string().url(),
  })).optional(),
  inline: z.array(z.object({
    title: z.string(),
    link: z.string().url(),
  })).optional(),
}).optional();

const SerpApiRelatedQuestionSchema = z.object({
  question: z.string(),
  snippet: z.string().optional(),
  title: z.string().optional(),
  link: z.string().url().optional(),
}).optional();

const SerpApiRelatedSearchSchema = z.object({
  query: z.string(),
  link: z.string().url().optional(),
}).optional();

const SerpApiOrganicResultSchema = z.object({
  position: z.number().int().positive(),
  title: z.string(),
  link: z.string().url(),
  snippet: z.string().optional(),
  source: z.string().optional(),
  domain: z.string().optional(),
  cached_page_link: z.string().url().optional(),
  related_pages_link: z.string().url().optional(),
  rich_snippet: z.object({
    top: z.object({
      extensions: z.array(z.string()).optional(),
    }).optional(),
    bottom: z.object({
      extensions: z.array(z.string()).optional(),
    }).optional(),
  }).optional(),
  thumbnail: z.string().url().optional(),
  sitelinks: z.object({
    expanded: z.array(z.object({
      title: z.string(),
      link: z.string().url(),
    })).optional(),
    inline: z.array(z.object({
      title: z.string(),
      link: z.string().url(),
    })).optional(),
  }).optional(),
});

const SerpApiSearchMetadataSchema = z.object({
  id: z.string(),
  status: z.string(),
  json_endpoint: z.string().url().optional(),
  created_at: z.string(),
  processed_at: z.string().optional(),
  google_url: z.string().url().optional(),
  raw_html_file: z.string().url().optional(),
});

const SerpApiSearchParametersSchema = z.object({
  engine: z.string(),
  q: z.string(),
  gl: z.string().optional(),
  hl: z.string().optional(),
  num: z.string().optional(),
});

const SerpApiSearchResponseSchema = z.object({
  search_metadata: z.object({
    id: z.string(),
    status: z.string(),
    json_endpoint: z.string().url().optional(),
    created_at: z.string(),
    processed_at: z.string().optional(),
    google_url: z.string().url().optional(),
    raw_html_file: z.string().url().optional(),
  }),
  search_parameters: z.object({
    engine: z.string(),
    q: z.string(),
    gl: z.string().optional(),
    hl: z.string().optional(),
    num: z.string().optional(),
  }),
  organic_results: z.array(z.object({
    position: z.number().int().positive(),
    title: z.string(),
    link: z.string().url(),
    snippet: z.string().optional(),
    source: z.string().optional(),
    domain: z.string().optional(),
    cached_page_link: z.string().url().optional(),
    related_pages_link: z.string().url().optional(),
    rich_snippet: z.object({
      top: z.object({
        extensions: z.array(z.string()).optional(),
      }).optional(),
      bottom: z.object({
        extensions: z.array(z.string()).optional(),
      }).optional(),
    }).optional(),
    thumbnail: z.string().url().optional(),
    sitelinks: z.object({
      expanded: z.array(z.object({
        title: z.string(),
        link: z.string().url(),
      })).optional(),
      inline: z.array(z.object({
        title: z.string(),
        link: z.string().url(),
      })).optional(),
    }).optional(),
  })).optional(),
  related_questions: z.array(z.object({
    question: z.string(),
    snippet: z.string().optional(),
    title: z.string().optional(),
    link: z.string().url().optional(),
  })).optional(),
  related_searches: z.array(z.object({
    query: z.string(),
    link: z.string().url().optional(),
  })).optional(),
  error: z.string().optional(),
});

// ============================================================================
// Configuration
// ============================================================================

const SERPAPI_BASE_URL = "https://serpapi.com/search";

const REQUEST_TIMEOUT_MS = parseInt(process.env["RESEARCH_SEARCH_TIMEOUT_MS"] || "15000", 10);
const MAX_RETRIES = parseInt(process.env["RESEARCH_MAX_RETRIES"] || "2", 10);

// In-memory cache for search results (1 hour default TTL)
const searchCache = new Map<string, { data: ResearchSearchResult; expiresAt: number }>();
const CACHE_TTL_MS = parseInt(process.env["RESEARCH_CACHE_TTL_MS"] || "3600000", 10);

// In-memory rate limiter (per user/IP)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

// Reset functions for testing
export function resetRateLimit() {
  rateLimitMap.clear();
}

export function resetSearchCache() {
  searchCache.clear();
}

function checkRateLimit(key: string, limit = 30, windowMs = 60000): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= limit) {
    return false;
  }

  entry.count++;
  return true;
}

// ============================================================================
// Fetch with Timeout and Retries
// ============================================================================

async function fetchWithRetry<T>(
  url: string,
  options: RequestInit = {},
  retries = MAX_RETRIES
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const apiKey = process.env["SERPAPI_KEY"];

    if (!apiKey) {
      throw new Error("SerpApi credentials not configured");
    }

    const separator = url.includes("?") ? "&" : "?";
    const urlWithKey = `${url}${separator}api_key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(urlWithKey, {
      ...options,
      signal: controller.signal,
      headers: {
        "Accept": "application/json",
        "User-Agent": "Span/1.0 (+https://span.app)",
        ...options.headers,
      },
    });

    clearTimeout(timeoutId);

    if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After");
      const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : 2000;

      if (retries > 0) {
        await new Promise((r) => setTimeout(r, waitMs));
        return fetchWithRetry<T>(url, options, retries - 1);
      }
      throw new Error("Rate limited by SerpApi");
    }

    if (response.status >= 500) {
      if (retries > 0) {
        await new Promise((r) => setTimeout(r, 500 * (MAX_RETRIES - retries + 1)));
        return fetchWithRetry<T>(url, options, retries - 1);
      }
      throw new Error(`SerpApi server error: ${response.status}`);
    }

    if (response.status === 401 || response.status === 403) {
      throw new Error(`SerpApi authentication failed: ${response.status}`);
    }

    if (response.status === 400) {
      const errorData = await response.json().catch(() => ({}));
      const error = errorData.error || response.statusText;
      throw new Error(`SerpApi bad request: ${error}`);
    }

    if (!response.ok) {
      throw new Error(`SerpApi API error: ${response.status} ${response.statusText}`);
    }

    return response.json() as Promise<T>;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Request timeout");
    }
    throw error;
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

const OFFICIAL_DOMAINS: string[] = [
  "gov", "edu", "mil", "int",
  "state.gov", "usa.gov", "europa.eu", "who.int",
  "tfl.gov.uk", "gov.uk", "france.fr", "italia.it",
];

const GUIDE_DOMAINS: string[] = [
  "lonelyplanet.com", "roughguides.com", "cntraveler.com",
  "nationalgeographic.com", "fodors.com", "frommers.com",
  "ricksteves.com", "wikitravel.org",
  "wikivoyage.org", "tripadvisor.com", "culturetrip.com",
  "theculturetrip.com", "matadornetwork.com", "roadtrippers.com",
];

const REVIEW_DOMAINS: string[] = [
  "tripadvisor.com", "yelp.com", "google.com/reviews",
  "trustpilot.com", "angieslist.com", "zomato.com",
  "opentable.com", "resy.com",
];

const VIDEO_DOMAINS: string[] = [
  "youtube.com", "youtu.be", "vimeo.com", "dailymotion.com",
  "twitch.tv",
];

const FORUM_DOMAINS: string[] = [
  "reddit.com", "tripadvisor.com/forums", "flyertalk.com",
  "lonelyplanet.com/thorntree", "fodors.com/forums",
  "cruisecritic.com/forums", "disboards.com",
];

const BLOG_DOMAINS: string[] = [
  "blogspot.com", "wordpress.com", "medium.com", "substack.com",
  "ghost.io", "tumblr.com", "blogger.com",
];

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some(n => haystack.includes(n));
}

function inferType(url: string, source: string, domain: string): "article" | "guide" | "forum" | "video" | "official" | "blog" | "review" {
  const hostname = domain.toLowerCase();

  if (includesAny(hostname, OFFICIAL_DOMAINS)) return "official";
  if (includesAny(hostname, VIDEO_DOMAINS)) return "video";
  if (includesAny(hostname, REVIEW_DOMAINS)) return "review";
  if (includesAny(hostname, FORUM_DOMAINS)) return "forum";
  if (includesAny(hostname, GUIDE_DOMAINS)) return "guide";
  if (includesAny(hostname, BLOG_DOMAINS)) return "blog";

  const sourceLower = source.toLowerCase();
  if (sourceLower.includes("official") || sourceLower.includes("government")) return "official";
  if (sourceLower.includes("guide") || sourceLower.includes("lonely planet")) return "guide";
  if (sourceLower.includes("review") || sourceLower.includes("tripadvisor")) return "review";
  if (sourceLower.includes("forum") || sourceLower.includes("reddit")) return "forum";
  if (sourceLower.includes("video") || sourceLower.includes("youtube")) return "video";
  if (sourceLower.includes("blog")) return "blog";

  return "article";
}

function isOfficialSource(domain: string): boolean {
  const hostname = domain.toLowerCase();
  return includesAny(hostname, OFFICIAL_DOMAINS) || includesAny(hostname, GUIDE_DOMAINS);
}

function calculateConfidence(result: {
  domain: string;
  isVerified: boolean;
  type: string;
  snippet?: string;
  imageUrl?: string | undefined;
}): number {
  let score = 0.5;

  if (result.isVerified) score += 0.2;
  if (["official", "guide"].includes(result.type)) score += 0.1;
  if (includesAny(result.domain, OFFICIAL_DOMAINS)) score += 0.15;
  if (result.snippet && result.snippet.length > 100) score += 0.05;
  if (result.imageUrl) score += 0.05;

  return Math.min(score, 1.0);
}

function estimateReadingTime(snippet?: string): number {
  if (!snippet) return 0;
  const words = snippet.split(/\s+/).length;
  return Math.max(1, Math.ceil(words / 200));
}

function extractAuthor(_result: { source?: string | undefined; domain?: string | undefined }): string | undefined {
  return undefined;
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return "unknown";
  }
}

function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

function generateCacheKey(params: ResearchSearchParams): string {
  const keyParts = [
    params.query,
    params.destination || "",
    params.type,
    params.limit,
    params.recencyDays || "",
  ];
  return hashString(keyParts.join("|"));
}

function sanitizeQuery(query: string): string {
  return query
    .trim()
    .replace(/[<>]/g, "")
    .replace(/[|&;]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 500);
}

function validateQuery(query: string): boolean {
  return query.length >= 2 && query.length <= 500;
}

function getLocaleForDestination(destination?: string): { gl: string; hl: string } {
  if (!destination) return { gl: "us", hl: "en" };

  const localeMap: Record<string, { gl: string; hl: string }> = {
    paris: { gl: "fr", hl: "fr" },
    london: { gl: "uk", hl: "en" },
    tokyo: { gl: "jp", hl: "ja" },
    "new york": { gl: "us", hl: "en" },
    barcelona: { gl: "es", hl: "es" },
    rome: { gl: "it", hl: "it" },
    amsterdam: { gl: "nl", hl: "nl" },
    berlin: { gl: "de", hl: "de" },
    lisbon: { gl: "pt", hl: "pt" },
    copenhagen: { gl: "dk", hl: "da" },
    shanghai: { gl: "cn", hl: "zh" },
    beijing: { gl: "cn", hl: "zh" },
    sydney: { gl: "au", hl: "en" },
    melbourne: { gl: "au", hl: "en" },
    singapore: { gl: "sg", hl: "en" },
    hongkong: { gl: "hk", hl: "zh" },
    dubai: { gl: "ae", hl: "ar" },
    bangkok: { gl: "th", hl: "th" },
    seoul: { gl: "kr", hl: "ko" },
  };

  return localeMap[destination.toLowerCase()] || { gl: "us", hl: "en" };
}

// ============================================================================
// SerpApi Provider Implementation
// ============================================================================

async function fallbackToDemo(params: ResearchSearchParams): Promise<ResearchSearchResult> {
  const { getResearchProvider: getDemoResearchProvider } = await import("@/lib/demo/research");
  const demoProvider = getDemoResearchProvider();
  return demoProvider.search(params);
}

export const serpapiResearchProvider: ResearchProvider = {
  async search(params: ResearchSearchParams): Promise<ResearchSearchResult> {
    // Validate query - sanitize first, then validate (allows longer input that gets truncated)
    const cleanQuery = sanitizeQuery(params.query);
    if (!validateQuery(cleanQuery)) {
      throw new Error("Invalid search query: must be 2-500 characters after sanitization");
    }

    // Check rate limit (use a default key for now, could be enhanced with user ID)
    if (!checkRateLimit("global")) {
      throw new Error("Rate limit exceeded. Please try again later.");
    }

    // Check cache
    const cacheKey = generateCacheKey(params);
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      const cachedResult = cached.data;
      return {
        ...cachedResult,
        results: cachedResult.results.map(r => ({ ...r, retrievedAt: new Date().toISOString() })),
      };
    }

    // Build search URL
      const locale = getLocaleForDestination(params.destination);
      const searchParams = new URLSearchParams({
        engine: "google",
        q: cleanQuery,
        gl: locale.gl,
        hl: locale.hl,
        num: String(params.limit || 10),
        safe: "active",
      });

      if (params.recencyDays) {
        const recencyMap: Record<number, string> = {
          1: "d",
          7: "w",
          30: "m",
          365: "y",
        };
        const tbs = recencyMap[params.recencyDays];
        if (tbs) searchParams.append("tbs", `qdr:${tbs}`);
      }

      const url = `${SERPAPI_BASE_URL}?${searchParams.toString()}`;

      // Fetch with retry
      let rawResponse: any;
      try {
        rawResponse = await fetchWithRetry<any>(url);
      } catch (error) {
        // Only fallback on network/timeout errors, not on auth/validation errors
        if (error instanceof Error) {
          const message = error.message;
          if (
            message.includes("authentication failed") ||
            message.includes("credentials not configured") ||
            message.includes("bad request") ||
            message.includes("Rate limited")
          ) {
            throw error;
          }
        }
        console.error("SerpApi search failed, falling back to demo:", error);
        return fallbackToDemo(params);
      }

      // Validate response with Zod
      const parsedResponse = SerpApiSearchResponseSchema.safeParse(rawResponse);
      if (!parsedResponse.success) {
        console.error("SerpApi response validation failed:", parsedResponse.error);
        throw new Error("Invalid response from SerpApi");
      }

      const response = parsedResponse.data;

      // Check for API error
      if (response.error) {
        throw new Error(`SerpApi error: ${response.error}`);
      }

      // Process organic results
      const organicResults = response.organic_results || [];
      const seenUrls = new Set<string>();
      const results: ResearchResult[] = [];

      for (const item of organicResults) {
        // Skip duplicates by canonical URL
        if (seenUrls.has(item.link)) continue;
        seenUrls.add(item.link);

        const domain = item.domain || extractDomain(item.link);
        const type = inferType(item.link, item.source || "", domain);
        const isOfficial = isOfficialSource(domain);
        const snippet = item.snippet || "";
        const imageUrl = item.thumbnail;

        const confidence = calculateConfidence({
          domain,
          isVerified: false,
          type,
          snippet,
          imageUrl,
        });

        const result: ResearchResult = {
          id: hashString(item.link),
          title: item.title,
          url: item.link,
          source: item.source || domain,
          domain,
          snippet,
          type,
          publishedAt: undefined,
          retrievedAt: new Date().toISOString(),
          imageUrl,
          author: extractAuthor(item),
          readingTime: estimateReadingTime(snippet),
          isVerified: false,
          confidence,
        };

        results.push(result);
      }

      // Apply type filter if specified
      let filteredResults = results;
      if (params.type && params.type !== "all") {
        filteredResults = results.filter(r => r.type === params.type);
      }

      // Sort by confidence (highest first) then position
      filteredResults.sort((a, b) => {
        if (b.confidence !== a.confidence) return b.confidence - a.confidence;
        return 0;
      });

      // Limit results
      const finalResults = filteredResults.slice(0, params.limit || 10);

      const searchResult: ResearchSearchResult = {
        results: finalResults,
        searchId: `search-${Date.now()}`,
        searchedAt: new Date().toISOString(),
        params,
        totalResults: finalResults.length,
      };

      // Cache the result
      searchCache.set(cacheKey, {
        data: searchResult,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      return searchResult;
  },

  async getById(id: string): Promise<ResearchResult | null> {
    // Not implemented for live provider - would require storing/searching
    // Fallback to demo for consistency
    const { getResearchProvider: getDemoResearchProvider } = await import("@/lib/demo/research");
    const demoProvider = getDemoResearchProvider();
    return demoProvider.getById(id);
  },
};

export default serpapiResearchProvider;