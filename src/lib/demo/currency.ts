import { CurrencyRate, CurrencyConvertResult, CurrencyHistoryResult, CurrencyHistoryPoint, CurrencyProvider, MajorCurrencyCode } from "@/lib/domain/currency";

// Fixed demo rates (as of 2026-12-04, relative to USD)
const DEMO_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 149.5,
  CAD: 1.36,
  AUD: 1.53,
  CHF: 0.88,
  CNY: 7.24,
  INR: 83.1,
  SGD: 1.34,
  HKD: 7.78,
  NZD: 1.65,
  SEK: 10.6,
  NOK: 10.9,
  KRW: 1320,
  MXN: 17.2,
  BRL: 4.95,
  ZAR: 18.8,
  THB: 35.8,
  AED: 3.67,
};

const DEMO_TIMESTAMP = "2026-12-04T12:00:00Z";

function getRate(from: string, to: string): number {
  const fromRate = DEMO_RATES[from] || 1;
  const toRate = DEMO_RATES[to] || 1;
  return toRate / fromRate;
}

function generateHistoryPoints(from: string, to: string, days: number): CurrencyHistoryPoint[] {
  const points: CurrencyHistoryPoint[] = [];
  const baseRate = getRate(from, to);
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    // Add some realistic variation (±3%)
    const variation = 1 + (Math.random() - 0.5) * 0.06;
    const isoDate = date.toISOString().split("T")[0] ?? "";
    points.push({
      date: isoDate,
      rate: Number((baseRate * variation).toFixed(6)),
    });
  }

  return points;
}

export const demoCurrencyProvider: CurrencyProvider = {
  async getRate({ from, to }): Promise<CurrencyRate> {
    await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 200));

    const rate = getRate(from, to);
    return {
      base: from,
      target: to,
      rate,
      inverseRate: 1 / rate,
      timestamp: DEMO_TIMESTAMP,
      provider: "demo",
      isDemo: true,
    };
  },

  async convert({ from, to, amount }): Promise<CurrencyConvertResult> {
    await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 200));

    const rate = getRate(from, to);
    return {
      from,
      to,
      amount,
      converted: Number((amount * rate).toFixed(2)),
      rate,
      timestamp: DEMO_TIMESTAMP,
      provider: "demo",
      isDemo: true,
    };
  },

  async getHistory({ from, to, days }): Promise<CurrencyHistoryResult> {
    await new Promise((resolve) => setTimeout(resolve, 200 + Math.random() * 300));

    return {
      from,
      to,
      points: generateHistoryPoints(from, to, days),
      provider: "demo",
    };
  },

  async getSupportedCurrencies(): Promise<string[]> {
    return Object.keys(DEMO_RATES);
  },
};

// Real provider: Frankfurter.dev (ECB rates, free, no key)
export const frankfurterProvider: CurrencyProvider = {
  async getRate({ from, to }): Promise<CurrencyRate> {
    const response = await fetch(`https://api.frankfurter.dev/v1/latest?from=${from}&to=${to}`);
    if (!response.ok) throw new Error("Frankfurter API error");
    const data = await response.json();
    const rate = data.rates[to];
    return {
      base: from,
      target: to,
      rate,
      inverseRate: 1 / rate,
      timestamp: new Date().toISOString(),
      provider: "frankfurter",
      isDemo: false,
    };
  },

  async convert({ from, to, amount }): Promise<CurrencyConvertResult> {
    const response = await fetch(`https://api.frankfurter.dev/v1/latest?from=${from}&to=${to}&amount=${amount}`);
    if (!response.ok) throw new Error("Frankfurter API error");
    const data = await response.json();
    return {
      from,
      to,
      amount,
      converted: data.rates[to],
      rate: data.rates[to] / amount,
      timestamp: new Date().toISOString(),
      provider: "frankfurter",
      isDemo: false,
    };
  },

  async getHistory({ from, to, days }): Promise<CurrencyHistoryResult> {
    const endDate = new Date().toISOString().split("T")[0];
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toISOString().split("T")[0];

    const response = await fetch(
      `https://api.frankfurter.dev/v1/${startDateStr}..${endDate}?from=${from}&to=${to}`
    );
    if (!response.ok) throw new Error("Frankfurter API error");
    const data = await response.json();

    const points: CurrencyHistoryPoint[] = Object.entries(data.rates)
      .map(([date, rates]) => ({
        date,
        rate: (rates as Record<string, number>)[to],
      }))
      .filter((p): p is CurrencyHistoryPoint => typeof p.rate === "number");

    return {
      from,
      to,
      points,
      provider: "frankfurter",
    };
  },

  async getSupportedCurrencies(): Promise<string[]> {
    const response = await fetch("https://api.frankfurter.dev/v1/currencies");
    if (!response.ok) throw new Error("Frankfurter API error");
    const data = await response.json();
    return Object.keys(data);
  },
};

export function getCurrencyProvider(): CurrencyProvider {
  const provider = process.env['CURRENCY_PROVIDER'] || "demo";
  switch (provider) {
    case "frankfurter":
      return frankfurterProvider;
    default:
      return demoCurrencyProvider;
  }
}