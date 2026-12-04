"use client";

import { AlertCircle, ArrowLeftRight, CheckCircle, History, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { Separator } from "@/components/ui/Separator";
import { getCurrencyProvider } from "@/lib/demo/currency";
import { type CurrencyConvertResult, type CurrencyHistoryPoint, MAJOR_CURRENCIES, type MajorCurrencyCode } from "@/lib/domain/currency";
import { cn, formatCurrency, formatRelativeTime } from "@/lib/utils";

export function CurrencyConverter() {
  const [fromCurrency, setFromCurrency] = useState<MajorCurrencyCode>("USD");
  const [toCurrency, setToCurrency] = useState<MajorCurrencyCode>("EUR");
  const [amount, setAmount] = useState("1");
  const [result, setResult] = useState<CurrencyConvertResult | null>(null);
  const [history, setHistory] = useState<CurrencyHistoryPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastConversion, setLastConversion] = useState<CurrencyConvertResult | null>(null);
  const [isClient, setIsClient] = useState(false);

  const provider = getCurrencyProvider();

  useEffect(() => {
    setIsClient(true);
  }, []);

  const convert = useCallback(async () => {
    const numAmount = parseFloat(amount);
    if (Number.isNaN(numAmount) || numAmount <= 0) return;

    setLoading(true);
    setError(null);

    try {
      const conversion = await provider.convert({
        from: fromCurrency,
        to: toCurrency,
        amount: numAmount,
      });
      setResult(conversion);
      // Save to localStorage history
      if (typeof window !== "undefined") {
        const saved = JSON.parse(localStorage.getItem("span-currency-history") || "[]");
        const { from, to, amount: _amount, ...conversionRest } = conversion;
        const newEntry = { from: fromCurrency, to: toCurrency, amount: numAmount, ...conversionRest, timestamp: Date.now() };
        localStorage.setItem("span-currency-history", JSON.stringify([newEntry, ...saved.filter((e: any) => e.from !== fromCurrency || e.to !== toCurrency)].slice(0, 10)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conversion failed");
      // Fallback to demo
      try {
        const { demoCurrencyProvider } = await import("@/lib/demo/currency");
        const conversion = await demoCurrencyProvider.convert({
          from: fromCurrency,
          to: toCurrency,
          amount: numAmount,
        });
        setResult(conversion);
        setError("Using demo rates (live provider unavailable)");
      } catch {
        setError("Conversion completely failed");
      }
    } finally {
      setLoading(false);
    }
  }, [fromCurrency, toCurrency, amount, provider]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const hist = await provider.getHistory({ from: fromCurrency, to: toCurrency, days: 30 });
      setHistory(hist.points);
    } catch {
      // Fallback to demo
      try {
        const { demoCurrencyProvider } = await import("@/lib/demo/currency");
        const hist = await demoCurrencyProvider.getHistory({ from: fromCurrency, to: toCurrency, days: 30 });
        setHistory(hist.points);
      } catch {
        setHistory([]);
      }
    } finally {
      setHistoryLoading(false);
    }
  }, [fromCurrency, toCurrency, provider]);

  const swapCurrencies = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  // Auto-convert on amount change (debounced)
  useEffect(() => {
    const timer = setTimeout(convert, 300);
    return () => clearTimeout(timer);
  }, [convert]);

  // Load history when currencies change
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Load saved history on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = JSON.parse(localStorage.getItem("span-currency-history") || "[]");
    if (saved.length > 0) {
      setLastConversion(saved[0]);
    }
  }, []);

  // Client-side relative time formatter to avoid hydration mismatch
  const formatRelativeTimeClient = (timestamp: number) => {
    if (!isClient) return "...";
    const now = new Date();
    const d = new Date(timestamp);
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    }).format(new Date(timestamp));
  };

  const formattedResult = result
    ? formatCurrency(result.converted, result.to)
    : formatCurrency(parseFloat(amount) || 0, toCurrency);

  return (
    <Card variant="default" className="w-full max-w-2xl">
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display text-2xl font-semibold text-text">Currency Converter</h2>
          <Badge variant={result?.isDemo ? "demo" : "live"} size="sm">
            {result?.provider || "demo"}
          </Badge>
        </div>

        {/* Converter */}
        <div className="space-y-4">
          {/* From */}
          <div>
            <label htmlFor="from-amount" className="label-base">
              Amount
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <Input
                  id="from-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="font-mono text-lg"
                  disabled={loading}
                />
              </div>
              <Select value={fromCurrency} onValueChange={(v) => setFromCurrency(v as MajorCurrencyCode)} triggerClassName="w-36">
                <SelectTrigger className="justify-between">
                  <SelectValue placeholder="From" />
                </SelectTrigger>
                <SelectContent>
                  {MAJOR_CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      <span className="flex items-center gap-2">
                        <span>{c.flag}</span>
                        <span className="font-mono">{c.code}</span>
                        <span className="text-text-muted">{c.symbol}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Swap */}
          <Button
            variant="ghost"
            size="icon"
            className="mx-auto my-2"
            onClick={swapCurrencies}
            disabled={loading}
            aria-label="Swap currencies"
          >
            <ArrowLeftRight className={cn("h-5 w-5 transition-transform duration-fast", loading && "animate-spin")} />
          </Button>

          {/* To */}
          <div>
            <label htmlFor="to-amount" className="label-base">
              Result
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <Input
                  id="to-amount"
                  type="text"
                  value={formattedResult}
                  readOnly
                  className="font-mono text-lg bg-surface/50 text-accent-cool"
                />
              </div>
              <Select value={toCurrency} onValueChange={(v) => setToCurrency(v as MajorCurrencyCode)} triggerClassName="w-36">
                <SelectTrigger className="justify-between">
                  <SelectValue placeholder="To" />
                </SelectTrigger>
                <SelectContent>
                  {MAJOR_CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      <span className="flex items-center gap-2">
                        <span>{c.flag}</span>
                        <span className="font-mono">{c.code}</span>
                        <span className="text-text-muted">{c.symbol}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Rate Info */}
          {result && (
            <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2 text-text-muted">
                <span>1 {fromCurrency} = {result.rate.toFixed(4)} {toCurrency}</span>
                {result.isDemo && (
                  <Badge variant="demo" size="sm">Demo rate</Badge>
                )}
              </div>
              <div className="flex items-center gap-2 text-text-muted">
                <span>Updated {isClient ? formatRelativeTime(result.timestamp) : "..."}</span>
                {error && (
                  <span className="flex items-center gap-1 text-error">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {error}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* History Chart */}
        {history.length > 0 && (
          <div className="mt-6 pt-6 border-t border-border">
            <h3 className="font-medium text-text mb-3">30-Day History</h3>
            <div className="h-32 relative" role="img" aria-label={`Exchange rate chart for ${fromCurrency} to ${toCurrency} over 30 days`}>
              {historyLoading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="h-6 w-6 animate-spin text-accent-cool" />
                </div>
              ) : (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="w-full h-full"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-accent-cool)" stopOpacity="0.3" />
                      <stop offset="100%" stopColor="var(--color-accent-cool)" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {(() => {
                    const rates = history.map((p) => p.rate);
                    const minRate = Math.min(...rates);
                    const maxRate = Math.max(...rates);
                    const range = maxRate - minRate || 1;
                    return (
                      <>
                        <path
                          d={`M0,${history.map((p, i) => 100 - ((p.rate - minRate) / range) * 80 + 10).join(" L")}`}
                          stroke="var(--color-accent-cool)"
                          strokeWidth="1.5"
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d={`M0,110 ${history.map((p, i) => `${(i / (history.length - 1)) * 100},${100 - ((p.rate - minRate) / range) * 80 + 10}`).join(" L")} 100,110 0,110`}
                          fill="url(#areaGradient)"
                        />
                      </>
                    );
                  })()}
                </svg>
              )}
              <div className="flex justify-between text-xs text-text-muted mt-2">
                <span>{history[history.length - 1]?.date}</span>
                <span>{history[0]?.date}</span>
              </div>
            </div>
          </div>
        )}

        {/* Recent Conversions */}
        <div className="mt-6 pt-6 border-t border-border">
          <h3 className="font-medium text-text mb-3 flex items-center gap-2">
            <History className="h-5 w-5" />
            Recent Conversions
          </h3>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {(() => {
              if (typeof window === "undefined") return [];
              const saved = JSON.parse(localStorage.getItem("span-currency-history") || "[]");
              return saved.slice(0, 5).map((entry: any, i: number) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2 bg-surface-elevated/50 rounded-lg border border-border"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm text-text">
                      {formatCurrency(entry.amount, entry.from)}
                    </span>
                    <ArrowLeftRight className="h-4 w-4 text-text-muted" />
                    <span className="font-mono text-sm text-accent-cool">
                      {formatCurrency(entry.converted, entry.to)}
                    </span>
                  </div>
                  <span className="text-xs text-text-muted">
                    {isClient ? formatRelativeTime(entry.timestamp) : "..."}
                  </span>
                </div>
              ));
            })()}
          </div>
        </div>
      </div>
    </Card>
  );
}