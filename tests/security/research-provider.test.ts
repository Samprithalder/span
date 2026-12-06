import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ResearchSearchParams } from "@/lib/domain/research";
import { resetRateLimit, resetSearchCache, serpapiResearchProvider } from "@/lib/providers/serpapi";

// Helper to create a proper Response-like mock
function createMockResponse(data: unknown, options: { status?: number; headers?: Record<string, string> } = {}) {
  const { status = 200, headers = {} } = options;
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) => headers[name.toLowerCase()] || null,
    },
    json: () => Promise.resolve(data),
    text: () => Promise.resolve(""),
  };
}

// Type for accessing mock calls on global.fetch
type FetchMock = { mock: { calls: Array<[RequestInfo | URL, RequestInit?]> } };

describe("SerpApi Research Provider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    resetRateLimit();
    resetSearchCache();
    process.env["SERPAPI_KEY"] = "test_serpapi_key";
    process.env["RESEARCH_SEARCH_TIMEOUT_MS"] = "15000";
    process.env["RESEARCH_MAX_RETRIES"] = "2";
    process.env["RESEARCH_CACHE_TTL_MS"] = "3600000";
  });

  afterEach(() => {
    vi.useRealTimers();
    resetRateLimit();
    resetSearchCache();
    delete process.env["SERPAPI_KEY"];
    delete process.env["RESEARCH_SEARCH_TIMEOUT_MS"];
    delete process.env["RESEARCH_MAX_RETRIES"];
    delete process.env["RESEARCH_CACHE_TTL_MS"];
  });

  const baseOrganicResult = {
    position: 1,
    title: "Test Research Result",
    link: "https://example.com/test-article",
    snippet: "This is a test snippet for a research result about travel.",
    source: "Example Source",
    domain: "example.com",
    thumbnail: "https://example.com/image.jpg",
  };

  function createMockSerpApiResponse(overrides: Record<string, unknown> = {}) {
    return {
      search_metadata: {
        id: "search_123",
        status: "Success",
        created_at: new Date().toISOString(),
        processed_at: new Date().toISOString(),
      },
      search_parameters: {
        engine: "google",
        q: "test query",
        gl: "us",
        hl: "en",
        num: "10",
      },
      organic_results: overrides["organic_results"] || [baseOrganicResult],
      ...overrides,
    };
  }

  const defaultSearchParams: ResearchSearchParams = {
    query: "Paris travel guide",
    destination: "Paris",
    type: "all",
    limit: 10,
    recencyDays: 30,
  };

  async function runSearch(params: ResearchSearchParams) {
    const searchPromise = serpapiResearchProvider.search(params);
    await vi.runAllTimersAsync();
    const result = await searchPromise;
    return result;
  }

  describe("search", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.useFakeTimers();
      resetRateLimit();
      resetSearchCache();
      process.env["SERPAPI_KEY"] = "test_serpapi_key";
    });

    afterEach(() => {
      vi.useRealTimers();
      resetRateLimit();
      resetSearchCache();
      delete process.env["SERPAPI_KEY"];
    });

    it("validates required query parameter", async () => {
      await expect(
        serpapiResearchProvider.search({
          ...defaultSearchParams,
          query: "",
        })
      ).rejects.toThrow("Invalid search query: must be 2-500 characters");
    });

    it("validates query too short", async () => {
      await expect(
        serpapiResearchProvider.search({
          ...defaultSearchParams,
          query: "a",
        })
      ).rejects.toThrow("Invalid search query: must be 2-500 characters");
    });

    // This test is removed - we now allow longer queries that get truncated to 500 chars

    it("returns mapped results on success", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      const result = await runSearch(defaultSearchParams);

      expect(result.results).toHaveLength(1);
      const item = result.results[0];
      expect(item).toBeDefined();
      if (!item) return;

      expect(item.id).toBeDefined();
      expect(item.title).toBe("Test Research Result");
      expect(item.url).toBe("https://example.com/test-article");
      expect(item.source).toBe("Example Source");
      expect(item.domain).toBe("example.com");
      expect(item.snippet).toBe("This is a test snippet for a research result about travel.");
      expect(item.type).toBe("article");
      expect(item.imageUrl).toBe("https://example.com/image.jpg");
      expect(item.retrievedAt).toBeDefined();
      expect(item.confidence).toBeGreaterThan(0);
      expect(item.confidence).toBeLessThanOrEqual(1);
      expect(item.readingTime).toBeGreaterThan(0);
      expect(item.isVerified).toBe(false);
    }, 10000);

    it("maps multiple results correctly", async () => {
      const mockResponse = createMockSerpApiResponse({
        organic_results: [
          { ...baseOrganicResult, position: 1, title: "First Result", link: "https://example.com/first" },
          { ...baseOrganicResult, position: 2, title: "Second Result", link: "https://example.com/second", source: "Lonely Planet", domain: "lonelyplanet.com" },
          { ...baseOrganicResult, position: 3, title: "Third Result", link: "https://youtube.com/watch?v=123", domain: "youtube.com" },
        ],
      });
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      const result = await runSearch({
        ...defaultSearchParams,
        limit: 10,
      });

      expect(result.results).toHaveLength(3);
      // Results are sorted by confidence (guide > article > video)
      expect(result.results[0]?.title).toBe("Second Result"); // Lonely Planet = guide = highest confidence
      expect(result.results[1]?.title).toBe("First Result");  // generic = article
      expect(result.results[2]?.title).toBe("Third Result");  // YouTube = video = lower confidence
    }, 10000);

    it("deduplicates results by URL", async () => {
      const mockResponse = createMockSerpApiResponse({
        organic_results: [
          { ...baseOrganicResult, position: 1, title: "First", link: "https://example.com/same" },
          { ...baseOrganicResult, position: 2, title: "Duplicate", link: "https://example.com/same" },
          { ...baseOrganicResult, position: 3, title: "Third", link: "https://example.com/third" },
        ],
      });
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      const result = await runSearch(defaultSearchParams);

      expect(result.results).toHaveLength(2);
      expect(result.results[0]?.title).toBe("First");
      expect(result.results[1]?.title).toBe("Third");
    }, 10000);

    it("returns empty results when no organic results", async () => {
      const mockResponse = createMockSerpApiResponse({ organic_results: [] });
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      const result = await runSearch(defaultSearchParams);

      expect(result.results).toHaveLength(0);
    }, 10000);

    it("infers official type for government domains", async () => {
      const mockResponse = createMockSerpApiResponse({
        organic_results: [
          { ...baseOrganicResult, position: 1, title: "Official Guide", link: "https://gov.uk/travel", domain: "gov.uk" },
          { ...baseOrganicResult, position: 2, title: "University Research", link: "https://edu.edu/travel", domain: "edu.edu" },
        ],
      });
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      const result = await runSearch(defaultSearchParams);

      expect(result.results[0]?.type).toBe("official");
      expect(result.results[1]?.type).toBe("official");
    }, 10000);

    it("infers guide type for known guide domains", async () => {
      const mockResponse = createMockSerpApiResponse({
        organic_results: [
          { ...baseOrganicResult, position: 1, title: "Lonely Planet", link: "https://lonelyplanet.com/paris", domain: "lonelyplanet.com" },
          { ...baseOrganicResult, position: 2, title: "Rick Steves", link: "https://ricksteves.com/europe", domain: "ricksteves.com" },
        ],
      });
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      const result = await runSearch(defaultSearchParams);

      expect(result.results[0]?.type).toBe("guide");
      expect(result.results[1]?.type).toBe("guide");
    }, 10000);

    it("infers video type for YouTube", async () => {
      const mockResponse = createMockSerpApiResponse({
        organic_results: [
          { ...baseOrganicResult, position: 1, title: "Travel Video", link: "https://youtube.com/watch?v=abc", domain: "youtube.com" },
          { ...baseOrganicResult, position: 2, title: "Vimeo Video", link: "https://vimeo.com/123", domain: "vimeo.com" },
        ],
      });
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      const result = await runSearch(defaultSearchParams);

      expect(result.results[0]?.type).toBe("video");
      expect(result.results[1]?.type).toBe("video");
    }, 10000);

    it("infers review type for TripAdvisor", async () => {
      const mockResponse = createMockSerpApiResponse({
        organic_results: [
          { ...baseOrganicResult, position: 1, title: "Hotel Review", link: "https://tripadvisor.com/hotel/123", domain: "tripadvisor.com" },
          { ...baseOrganicResult, position: 2, title: "Yelp Review", link: "https://yelp.com/biz/abc", domain: "yelp.com" },
        ],
      });
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      const result = await runSearch(defaultSearchParams);

      expect(result.results[0]?.type).toBe("review");
      expect(result.results[1]?.type).toBe("review");
    }, 10000);

    it("infers forum type for Reddit", async () => {
      const mockResponse = createMockSerpApiResponse({
        organic_results: [
          { ...baseOrganicResult, position: 1, title: "Reddit Thread", link: "https://reddit.com/r/travel/comments/abc", domain: "reddit.com" },
          { ...baseOrganicResult, position: 2, title: "FlyerTalk", link: "https://flyertalk.com/forum/123", domain: "flyertalk.com" },
        ],
      });
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      const result = await runSearch(defaultSearchParams);

      expect(result.results[0]?.type).toBe("forum");
      expect(result.results[1]?.type).toBe("forum");
    }, 10000);

    it("calculates confidence based on source quality", async () => {
      const mockResponse = createMockSerpApiResponse({
        organic_results: [
          { ...baseOrganicResult, position: 1, title: "Official", link: "https://gov.uk/travel", domain: "gov.uk", snippet: "Long snippet with lots of detail about the travel destination and what to see and do".repeat(3) },
          { ...baseOrganicResult, position: 2, title: "Random Blog", link: "https://randomblog.com/travel", domain: "randomblog.com", snippet: "Short" },
        ],
      });
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      const result = await runSearch(defaultSearchParams);

      expect(result.results[0]?.confidence).toBeGreaterThan(result.results[1]?.confidence || 0);
    }, 10000);

    it("handles 429 rate limit with retry", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockResponse({}, { status: 429, headers: { "retry-after": "1" } }))
        .mockResolvedValueOnce(createMockResponse(mockResponse));

      const result = await runSearch(defaultSearchParams);

      expect(result.results).toHaveLength(1);
    }, 10000);

    it("handles 5xx server error with retry", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn()
        .mockResolvedValueOnce(createMockResponse({}, { status: 500 }))
        .mockResolvedValueOnce(createMockResponse(mockResponse));

      const result = await runSearch(defaultSearchParams);

      expect(result.results).toHaveLength(1);
    }, 10000);

    it("throws on 401 authentication failure", async () => {
      global.fetch = vi.fn().mockResolvedValue(createMockResponse({}, { status: 401 }));

      await expect(
        serpapiResearchProvider.search(defaultSearchParams)
      ).rejects.toThrow("SerpApi authentication failed: 401");
    }, 10000);

    it("throws on 403 forbidden", async () => {
      global.fetch = vi.fn().mockResolvedValue(createMockResponse({}, { status: 403 }));

      await expect(
        serpapiResearchProvider.search(defaultSearchParams)
      ).rejects.toThrow("SerpApi authentication failed: 403");
    }, 10000);

    it("throws on 400 bad request", async () => {
      global.fetch = vi.fn().mockResolvedValue(createMockResponse({ error: "Invalid query" }, { status: 400 }));

      await expect(
        serpapiResearchProvider.search(defaultSearchParams)
      ).rejects.toThrow("SerpApi bad request: Invalid query");
    }, 10000);



    it("throws when credentials missing", async () => {
      delete process.env["SERPAPI_KEY"];

      await expect(
        serpapiResearchProvider.search(defaultSearchParams)
      ).rejects.toThrow("SerpApi credentials not configured");
    }, 10000);

    it("caches results and returns from cache on subsequent calls", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      // First call
      const result1 = await runSearch(defaultSearchParams);
      expect(result1.results).toHaveLength(1);

      // Second call with same params should use cache
      const result2 = await runSearch(defaultSearchParams);
      expect(result2.results).toHaveLength(1);

      // fetch should only be called once
      expect(global.fetch).toHaveBeenCalledTimes(1);
    }, 10000);

    it("caches results with default TTL", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      // First call
      await runSearch(defaultSearchParams);
      // Second call with same params should use cache
      await runSearch(defaultSearchParams);

      // fetch should only be called once due to caching
      expect(global.fetch).toHaveBeenCalledTimes(1);
    }, 10000);
  });

  describe("getById", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.useFakeTimers();
      resetRateLimit();
      resetSearchCache();
      process.env["SERPAPI_KEY"] = "test_serpapi_key";
    });

    afterEach(() => {
      vi.useRealTimers();
      resetRateLimit();
      resetSearchCache();
      delete process.env["SERPAPI_KEY"];
    });

    it("returns null for invalid ID", async () => {
      const result = await serpapiResearchProvider.getById("");
      expect(result).toBeNull();
    });

    it("falls back to demo provider", async () => {
      // Since live provider doesn't implement getById, it falls back to demo
      const result = await serpapiResearchProvider.getById("res-paris-1");
      // Demo provider has this ID
      expect(result).not.toBeNull();
      if (result) {
        expect(result.id).toBe("res-paris-1");
      }
    });
  });

  describe("sanitization", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.useFakeTimers();
      resetRateLimit();
      resetSearchCache();
      process.env["SERPAPI_KEY"] = "test_serpapi_key";
    });

    afterEach(() => {
      vi.useRealTimers();
      resetRateLimit();
      resetSearchCache();
      delete process.env["SERPAPI_KEY"];
    });

    it("sanitizes query by removing special characters", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      await runSearch({
        ...defaultSearchParams,
        query: "Paris <script>alert('xss')</script> travel",
      });

      // The query should be sanitized before sending to API
      const fetchCall = (global.fetch as unknown as FetchMock).mock.calls[0]!;
      const url = fetchCall[0] as string;
      expect(url).not.toContain("<script>");
      expect(url).not.toContain(">");
    }, 10000);

    it("truncates query to max length", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      const longQuery = "a".repeat(1000);
      await serpapiResearchProvider.search({
        ...defaultSearchParams,
        query: longQuery,
      });

      const fetchCall = (global.fetch as unknown as FetchMock).mock.calls[0]!;
      const url = fetchCall[0] as string;
      // Query should be truncated to 500 chars
      const queryParam = new URL(url).searchParams.get("q");
      expect(queryParam?.length).toBeLessThanOrEqual(500);
    }, 10000);
  });

  describe("locale handling", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.useFakeTimers();
      resetRateLimit();
      resetSearchCache();
      process.env["SERPAPI_KEY"] = "test_serpapi_key";
    });

    afterEach(() => {
      vi.useRealTimers();
      resetRateLimit();
      resetSearchCache();
      delete process.env["SERPAPI_KEY"];
    });

    it("uses correct locale for Paris", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      await runSearch({
        ...defaultSearchParams,
        destination: "Paris",
      });

      const fetchCall = (global.fetch as unknown as FetchMock).mock.calls[0]!;
      const url = fetchCall[0] as string;
      const params = new URL(url).searchParams;
      expect(params.get("gl")).toBe("fr");
      expect(params.get("hl")).toBe("fr");
    }, 10000);

    it("uses correct locale for Tokyo", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      await runSearch({
        ...defaultSearchParams,
        destination: "Tokyo",
      });

      const fetchCall = (global.fetch as unknown as FetchMock).mock.calls[0]!;
      const url = fetchCall[0] as string;
      const params = new URL(url).searchParams;
      expect(params.get("gl")).toBe("jp");
      expect(params.get("hl")).toBe("ja");
    }, 10000);

    it("defaults to US English for unknown destination", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      await runSearch({
        ...defaultSearchParams,
        destination: "UnknownCity",
      });

      const fetchCall = (global.fetch as unknown as FetchMock).mock.calls[0]!;
      const url = fetchCall[0] as string;
      const params = new URL(url).searchParams;
      expect(params.get("gl")).toBe("us");
      expect(params.get("hl")).toBe("en");
    }, 10000);
  });

  describe("recency filter", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      vi.useFakeTimers();
      resetRateLimit();
      resetSearchCache();
      process.env["SERPAPI_KEY"] = "test_serpapi_key";
    });

    afterEach(() => {
      vi.useRealTimers();
      resetRateLimit();
      resetSearchCache();
      delete process.env["SERPAPI_KEY"];
    });

    it("adds tbs parameter for day recency", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      await runSearch({
        ...defaultSearchParams,
        recencyDays: 1,
      });

      const fetchCall = (global.fetch as unknown as FetchMock).mock.calls[0]!;
      const url = fetchCall[0] as string;
      const params = new URL(url).searchParams;
      expect(params.get("tbs")).toBe("qdr:d");
    }, 10000);

    it("adds tbs parameter for week recency", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      await runSearch({
        ...defaultSearchParams,
        recencyDays: 7,
      });

      const fetchCall = (global.fetch as unknown as FetchMock).mock.calls[0]!;
      const url = fetchCall[0] as string;
      const params = new URL(url).searchParams;
      expect(params.get("tbs")).toBe("qdr:w");
    }, 10000);

    it("adds tbs parameter for month recency", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      await runSearch({
        ...defaultSearchParams,
        recencyDays: 30,
      });

      const fetchCall = (global.fetch as unknown as FetchMock).mock.calls[0]!;
      const url = fetchCall[0] as string;
      const params = new URL(url).searchParams;
      expect(params.get("tbs")).toBe("qdr:m");
    }, 10000);

    it("adds tbs parameter for year recency", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      await runSearch({
        ...defaultSearchParams,
        recencyDays: 365,
      });

      const fetchCall = (global.fetch as unknown as FetchMock).mock.calls[0]!;
      const url = fetchCall[0] as string;
      const params = new URL(url).searchParams;
      expect(params.get("tbs")).toBe("qdr:y");
    }, 10000);

    it("does not add tbs for unknown recency", async () => {
      const mockResponse = createMockSerpApiResponse();
      global.fetch = vi.fn().mockResolvedValue(createMockResponse(mockResponse));

      await runSearch({
        ...defaultSearchParams,
        recencyDays: 14,
      });

      const fetchCall = (global.fetch as unknown as FetchMock).mock.calls[0]!;
      const url = fetchCall[0] as string;
      const params = new URL(url).searchParams;
      expect(params.get("tbs")).toBeNull();
    }, 10000);
  });
});