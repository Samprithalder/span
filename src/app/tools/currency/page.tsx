import { Metadata } from "next";
import { CurrencyConverter } from "@/components/travel/CurrencyConverter";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Coins, TrendingUp, History, Clock, Globe, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Currency Converter",
  description: "Convert currencies with real-time rates, 30-day history, and recent conversions.",
};

const FEATURES = [
  { icon: TrendingUp, title: "Live Rates", desc: "Real-time exchange rates from ECB and other providers" },
  { icon: History, title: "30-Day History", desc: "Visualize rate trends over the past month" },
  { icon: Clock, title: "Recent Conversions", desc: "Quick access to your last conversions" },
  { icon: Globe, title: "20+ Currencies", desc: "Major world currencies with flags and symbols" },
];

export default function CurrencyPage() {
  return (
    <div className="min-h-screen bg-base">
      {/* Hero */}
      <section className="relative py-12 lg:py-16 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-surface to-base" />
        <div className="container-content relative">
          <Badge variant="demo" className="mb-4 inline-flex">
            <Coins className="h-3 w-3 mr-1" />
            Demo Mode — Frankfurter.dev (ECB) rates
          </Badge>
          <h1 className="font-display text-3xl lg:text-4xl font-bold text-text mb-2">
            Currency <span className="gradient-cool">converter</span>
          </h1>
          <p className="text-text-muted max-w-2xl">
            Convert between 20+ currencies with real-time rates, historical charts, and conversion history.
          </p>
        </div>
      </section>

      {/* Converter */}
      <section className="py-8 lg:py-12">
        <div className="container-content">
          <div className="max-w-3xl mx-auto mb-16">
            <CurrencyConverter />
          </div>

          {/* Features */}
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map((feature) => (
              <Card key={feature.title} variant="default" className="text-center">
                <div className="p-6">
                  <div className="w-12 h-12 rounded-xl bg-accent-cool/10 flex items-center justify-center mx-auto mb-4">
                    <feature.icon className="h-6 w-6 text-accent-cool" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-text mb-2">{feature.title}</h3>
                  <p className="text-text-muted text-sm">{feature.desc}</p>
                </div>
              </Card>
            ))}
          </div>

          {/* Provider Info */}
          <Card variant="default" className="mt-12">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-accent-warm/10 flex items-center justify-center">
                  <AlertCircle className="h-5 w-5 text-accent-warm" />
                </div>
                <div>
                  <h3 className="font-medium text-text">Data Source</h3>
                  <p className="text-sm text-text-muted">
                    Demo mode uses fixed rates. In production, rates come from Frankfurter.dev (European Central Bank)
                    with hourly updates. Rates are indicative only — check with your bank for actual transaction rates.
                  </p>
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4 text-sm">
                <div className="p-3 bg-surface-elevated/50 rounded-lg">
                  <p className="font-medium text-text">Update Frequency</p>
                  <p className="text-text-muted">Hourly (ECB)</p>
                </div>
                <div className="p-3 bg-surface-elevated/50 rounded-lg">
                  <p className="font-medium text-text">Base Currency</p>
                  <p className="text-text-muted">EUR (ECB reference)</p>
                </div>
                <div className="p-3 bg-surface-elevated/50 rounded-lg">
                  <p className="font-medium text-text">Coverage</p>
                  <p className="text-text-muted">30+ currencies</p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}