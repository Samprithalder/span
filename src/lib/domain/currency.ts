import { z } from "zod";

export const CurrencyRateSchema = z.object({
  base: z.string().length(3),
  target: z.string().length(3),
  rate: z.number(),
  inverseRate: z.number(),
  timestamp: z.string(), // ISO datetime
  provider: z.enum(["demo", "frankfurter", "exchangerate"]),
  isDemo: z.boolean(),
  isStale: z.boolean().optional(),
});

export const CurrencyConvertParamsSchema = z.object({
  from: z.string().length(3),
  to: z.string().length(3),
  amount: z.number().positive(),
});

export const CurrencyConvertResultSchema = z.object({
  from: z.string().length(3),
  to: z.string().length(3),
  amount: z.number(),
  converted: z.number(),
  rate: z.number(),
  timestamp: z.string(),
  provider: z.enum(["demo", "frankfurter", "exchangerate"]),
  isDemo: z.boolean(),
  isStale: z.boolean().optional(),
});

export const CurrencyHistoryParamsSchema = z.object({
  from: z.string().length(3),
  to: z.string().length(3),
  days: z.number().int().min(1).max(365).default(30),
});

export const CurrencyHistoryPointSchema = z.object({
  date: z.string(),
  rate: z.number(),
});

export const CurrencyHistoryResultSchema = z.object({
  from: z.string().length(3),
  to: z.string().length(3),
  points: z.array(CurrencyHistoryPointSchema),
  provider: z.enum(["demo", "frankfurter", "exchangerate"]),
  isStale: z.boolean().optional(),
});

export type CurrencyRate = z.infer<typeof CurrencyRateSchema>;
export type CurrencyConvertParams = z.infer<typeof CurrencyConvertParamsSchema>;
export type CurrencyConvertResult = z.infer<typeof CurrencyConvertResultSchema>;
export type CurrencyHistoryParams = z.infer<typeof CurrencyHistoryParamsSchema>;
export type CurrencyHistoryPoint = z.infer<typeof CurrencyHistoryPointSchema>;
export type CurrencyHistoryResult = z.infer<typeof CurrencyHistoryResultSchema>;

export interface CurrencyProvider {
  getRate(params: { from: string; to: string }): Promise<CurrencyRate>;
  convert(params: CurrencyConvertParams): Promise<CurrencyConvertResult>;
  getHistory(params: CurrencyHistoryParams): Promise<CurrencyHistoryResult>;
  getSupportedCurrencies(): Promise<string[]>;
}

export const MAJOR_CURRENCIES = [
  { code: "USD", name: "US Dollar", symbol: "$", flag: "🇺🇸" },
  { code: "EUR", name: "Euro", symbol: "€", flag: "🇪🇺" },
  { code: "GBP", name: "British Pound", symbol: "£", flag: "🇬🇧" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", flag: "🇯🇵" },
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$", flag: "🇨🇦" },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", flag: "🇦🇺" },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF", flag: "🇨🇭" },
  { code: "CNY", name: "Chinese Yuan", symbol: "¥", flag: "🇨🇳" },
  { code: "INR", name: "Indian Rupee", symbol: "₹", flag: "🇮🇳" },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", flag: "🇸🇬" },
  { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$", flag: "🇭🇰" },
  { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$", flag: "🇳🇿" },
  { code: "SEK", name: "Swedish Krona", symbol: "kr", flag: "🇸🇪" },
  { code: "NOK", name: "Norwegian Krone", symbol: "kr", flag: "🇳🇴" },
  { code: "KRW", name: "South Korean Won", symbol: "₩", flag: "🇰🇷" },
  { code: "MXN", name: "Mexican Peso", symbol: "$", flag: "🇲🇽" },
  { code: "BRL", name: "Brazilian Real", symbol: "R$", flag: "🇧🇷" },
  { code: "ZAR", name: "South African Rand", symbol: "R", flag: "🇿🇦" },
  { code: "THB", name: "Thai Baht", symbol: "฿", flag: "🇹🇭" },
  { code: "AED", name: "UAE Dirham", symbol: "د.إ", flag: "🇦🇪" },
] as const;

export type MajorCurrencyCode = (typeof MAJOR_CURRENCIES)[number]["code"];

export function isMajorCurrency(code: string): code is MajorCurrencyCode {
  return MAJOR_CURRENCIES.some((c) => c.code === code);
}