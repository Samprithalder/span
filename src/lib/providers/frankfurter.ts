import type {
  CurrencyConvertResult,
  CurrencyHistoryPoint,
  CurrencyHistoryResult,
  CurrencyProvider,
  CurrencyRate,
} from "@/lib/domain/currency";
import { CurrencyConvertResultSchema, CurrencyHistoryResultSchema, CurrencyRateSchema } from "@/lib/domain/currency";

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
  expiresAt: number;
}

interface FrankfurterLatestResponse {
  amount: number;
  base: string;
  date: string;
  rates: Record<string, number>;
}

interface FrankfurterHistoryResponse {
  amount: number;
  base: string;
  start_date: string;
  end_date: string;
  rates: Record<string, Record<string, number>>;
}

interface FrankfurterCurrenciesResponse {
  [code: string]: string;
}

const FRANKFURTER_BASE_URL = "https://api.frankfurter.dev/v1";

// Cache configuration
const CACHE_TTL_MS = parseInt(process.env["CURRENCY_CACHE_TTL_MS"] || "21600000", 10); // 6 hours
const CACHE_STALE_TTL_MS = parseInt(process.env["CURRENCY_STALE_TTL_MS"] || "86400000", 10); // 24 hours
const REQUEST_TIMEOUT_MS = parseInt(process.env["CURRENCY_TIMEOUT_MS"] || "10000", 10); // 10 seconds
const MAX_RETRIES = parseInt(process.env["CURRENCY_MAX_RETRIES"] || "2", 10);

// In-memory cache (Vercel Runtime Cache would be better for production)
const cache = new Map<string, CacheEntry<unknown>>();

function getCacheKey(prefix: string, ...parts: string[]): string {
  return `currency:${prefix}:${parts.join(":")}`;
}

function isCacheValid(entry: CacheEntry<unknown>): boolean {
  return Date.now() < entry.expiresAt;
}

function isCacheStale(entry: CacheEntry<unknown>): boolean {
  return Date.now() < entry.expiresAt + (CACHE_STALE_TTL_MS - CACHE_TTL_MS);
}

function setCache<T>(key: string, data: T): void {
  const now = Date.now();
  cache.set(key, {
    data,
    fetchedAt: now,
    expiresAt: now + CACHE_TTL_MS,
  } as CacheEntry<T>);
}

function getCache<T>(key: string): { data: T; isStale: boolean } | null {
  const entry = cache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;

  if (isCacheValid(entry)) {
    return { data: entry.data, isStale: false };
  }

  if (isCacheStale(entry)) {
    return { data: entry.data, isStale: true };
  }

  // Expired - remove from cache
  cache.delete(key);
  return null;
}

function clearCache(prefix?: string): void {
  if (!prefix) {
    cache.clear();
    return;
  }
  for (const key of cache.keys()) {
    if (key.startsWith(`currency:${prefix}`)) {
      cache.delete(key);
    }
  }
}

// Fetch with timeout and retries
async function fetchWithRetry<T>(
  url: string,
  options: RequestInit = {},
  retries = MAX_RETRIES
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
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
      // Rate limited - check Retry-After header
      const retryAfter = response.headers.get("Retry-After");
      const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : 2000;

      if (retries > 0) {
        await new Promise((r) => setTimeout(r, waitMs));
        return fetchWithRetry<T>(url, options, retries - 1);
      }

      throw new Error("Rate limited");
    }

    if (response.status >= 500) {
      if (retries > 0) {
        await new Promise((r) => setTimeout(r, 500 * (MAX_RETRIES - retries + 1)));
        return fetchWithRetry<T>(url, options, retries - 1);
      }
      throw new Error(`Server error: ${response.status}`);
    }

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error("Currency pair not found");
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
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

function validateCurrencyCode(code: string): boolean {
  return /^[A-Z]{3}$/.test(code);
}

function buildLatestUrl(from: string, to: string, amount?: number): string {
  const params = new URLSearchParams();
  params.set("from", from);
  params.set("to", to);
  if (amount !== undefined) {
    params.set("amount", String(amount));
  }
  return `${FRANKFURTER_BASE_URL}/latest?${params.toString()}`;
}

function buildHistoryUrl(from: string, to: string, days: number): string {
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const startStr = startDate.toISOString().split("T")[0];
  const endStr = endDate.toISOString().split("T")[0];

  const params = new URLSearchParams();
  params.set("from", from);
  params.set("to", to);

  return `${FRANKFURTER_BASE_URL}/${startStr}..${endStr}?${params.toString()}`;
}

function parseLatestResponse(data: FrankfurterLatestResponse, from: string, to: string): CurrencyRate {
  const rate = data.rates[to];
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
    throw new Error(`Invalid rate for ${from}/${to}: ${rate}`);
  }

  return {
    base: data.base,
    target: to,
    rate,
    inverseRate: 1 / rate,
    timestamp: new Date().toISOString(),
    provider: "frankfurter",
    isDemo: false,
  };
}

function parseConvertResponse(data: FrankfurterLatestResponse, from: string, to: string, amount: number): CurrencyConvertResult {
  const converted = data.rates[to];
  if (typeof converted !== "number" || !Number.isFinite(converted)) {
    throw new Error(`Invalid conversion result for ${from}/${to}`);
  }

  const rate = converted / amount;

  return {
    from,
    to,
    amount,
    converted,
    rate,
    timestamp: new Date().toISOString(),
    provider: "frankfurter",
    isDemo: false,
  };
}

function parseHistoryResponse(data: FrankfurterHistoryResponse, from: string, to: string): CurrencyHistoryResult {
  const points: CurrencyHistoryPoint[] = [];

  for (const [date, rates] of Object.entries(data.rates)) {
    const rate = rates[to];
    if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
      points.push({ date, rate });
    }
  }

  // Sort by date ascending
  points.sort((a, b) => a.date.localeCompare(b.date));

  return {
    from,
    to,
    points,
    provider: "frankfurter",
  };
}

export const frankfurterProvider: CurrencyProvider = {
  async getRate({ from, to }): Promise<CurrencyRate> {
    if (!validateCurrencyCode(from) || !validateCurrencyCode(to)) {
      throw new Error(`Invalid currency code: ${from}/${to}`);
    }

    const cacheKey = getCacheKey("rate", from, to);
    const cached = getCache(cacheKey);

    if (cached) {
      // Return cached rate (could be stale)
      const rateData = cached.data as CurrencyRate;
      return { ...rateData, isStale: cached.isStale };
    }

    try {
      const url = buildLatestUrl(from, to);
      const data = await fetchWithRetry<FrankfurterLatestResponse>(url);
      const rate = parseLatestResponse(data, from, to);

      setCache(cacheKey, rate);
      return rate;
    } catch (error) {
      // Try stale cache as fallback
      const staleCached = cache.get(cacheKey) as CacheEntry<CurrencyRate> | undefined;
      if (staleCached && isCacheStale(staleCached)) {
        console.warn(`Frankfurter rate fetch failed, using stale cache for ${from}/${to}:`, error);
        return { ...staleCached.data, isStale: true };
      }
      throw error;
    }
  },

  async convert({ from, to, amount }): Promise<CurrencyConvertResult> {
    if (!validateCurrencyCode(from) || !validateCurrencyCode(to)) {
      throw new Error(`Invalid currency code: ${from}/${to}`);
    }
    if (amount <= 0 || !Number.isFinite(amount)) {
      throw new Error("Amount must be a positive number");
    }

    const cacheKey = getCacheKey("convert", from, to, String(amount));
    const cached = getCache<CurrencyConvertResult>(cacheKey);

    if (cached) {
      const convertData = cached.data as CurrencyConvertResult;
      return { ...convertData, isStale: cached.isStale };
    }

    try {
      const url = buildLatestUrl(from, to, amount);
      const data = await fetchWithRetry<FrankfurterLatestResponse>(url);
      const result = parseConvertResponse(data, from, to, amount);

      setCache(cacheKey, result);
      return result;
    } catch (error) {
      const staleCached = cache.get(cacheKey) as CacheEntry<CurrencyConvertResult> | undefined;
      if (staleCached && isCacheStale(staleCached)) {
        console.warn(`Frankfurter convert failed, using stale cache for ${from}/${to}:`, error);
        return { ...staleCached.data, isStale: true };
      }
      throw error;
    }
  },

  async getHistory({ from, to, days }): Promise<CurrencyHistoryResult> {
    if (!validateCurrencyCode(from) || !validateCurrencyCode(to)) {
      throw new Error(`Invalid currency code: ${from}/${to}`);
    }
    if (days < 1 || days > 365) {
      throw new Error("Days must be between 1 and 365");
    }

    const cacheKey = getCacheKey("history", from, to, String(days));
    const cached = getCache<CurrencyHistoryResult>(cacheKey);

    if (cached) {
      const historyData = cached.data as CurrencyHistoryResult;
      return { ...historyData, isStale: cached.isStale };
    }

    try {
      const url = buildHistoryUrl(from, to, days);
      const data = await fetchWithRetry<FrankfurterHistoryResponse>(url);
      const result = parseHistoryResponse(data, from, to);

      setCache(cacheKey, result);
      return result;
    } catch (error) {
      const staleCached = cache.get(cacheKey) as CacheEntry<CurrencyHistoryResult> | undefined;
      if (staleCached && isCacheStale(staleCached)) {
        console.warn(`Frankfurter history fetch failed, using stale cache for ${from}/${to}:`, error);
        return { ...staleCached.data, isStale: true };
      }
      throw error;
    }
  },

  async getSupportedCurrencies(): Promise<string[]> {
    const cacheKey = getCacheKey("supported");
    const cached = getCache<string[]>(cacheKey);

    if (cached) {
      return cached.data;
    }

    try {
      const data = await fetchWithRetry<FrankfurterCurrenciesResponse>(
        `${FRANKFURTER_BASE_URL}/currencies`
      );
      const currencies = Object.keys(data);
      setCache(cacheKey, currencies);
      return currencies;
    } catch (error) {
      const staleCached = cache.get(cacheKey) as CacheEntry<string[]> | undefined;
      if (staleCached && isCacheStale(staleCached)) {
        console.warn("Frankfurter currencies fetch failed, using stale cache:", error);
        return staleCached.data;
      }
      throw error;
    }
  },
};

// Export cache utilities for testing/admin
export const currencyCache = {
  get: getCache,
  set: setCache,
  clear: clearCache,
  stats: () => ({
    size: cache.size,
    keys: Array.from(cache.keys()),
  }),
};