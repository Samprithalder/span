"use client";

import { Bookmark, Clock, Image as ImageIcon, Loader2, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn, formatCurrency } from "@/lib/utils";

interface DestinationCardProps {
  image: string;
  city: string;
  country: string;
  description?: string;
  priceFrom?: number;
  currency?: string;
  duration?: string;
  climate?: string;
  vibe?: string[];
  href: string;
  isDemo?: boolean;
  onSave?: (id: string) => void;
  saved?: boolean;
}

export function DestinationCard({
  image,
  city,
  country,
  description,
  priceFrom,
  currency = "USD",
  duration,
  climate,
  vibe,
  href,
  isDemo = true,
  onSave,
  saved = false,
}: DestinationCardProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);

  const handleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onSave) {
      setSaveLoading(true);
      onSave(href);
      setTimeout(() => setSaveLoading(false), 500);
    }
  };

  return (
    <Card variant="interactive" className="group overflow-hidden h-full flex flex-col">
      {/* Image */}
      <div className="relative aspect-[4/5] overflow-hidden">
        {!imageLoaded && !imageError && (
          <div className="absolute inset-0 skeleton" aria-hidden="true" />
        )}
        {imageError ? (
          <div className="absolute inset-0 flex items-center justify-center bg-surface-elevated">
            <ImageIcon className="h-12 w-12 text-text-muted" aria-hidden="true" />
          </div>
        ) : (
          <Image
            src={image}
            alt={`${city}, ${country}`}
            fill
            className={cn(
              "object-cover transition-all duration-slow ease-out",
              "group-hover:scale-105",
              imageLoaded ? "opacity-100" : "opacity-0"
            )}
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageError(true)}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        )}
        {/* Gradient overlay */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-base/80 via-base/20 to-transparent"
          aria-hidden="true"
        />
        {/* Badges */}
        <div className="absolute top-3 left-3 right-3 flex justify-between">
          <div className="flex gap-2">
            {isDemo && <Badge variant="demo" size="sm">Demo</Badge>}
            {climate && (
              <Badge variant="default" size="sm">
                <MapPin className="h-3 w-3 mr-1" aria-hidden="true" />
                {climate}
              </Badge>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "bg-base/50 hover:bg-base/80 text-text",
              saved && "text-accent-warm"
            )}
            onClick={handleSave}
            disabled={saveLoading}
            aria-label={saved ? "Remove from trip" : "Save to trip"}
            aria-pressed={saved}
          >
            <Bookmark
              className={cn(
                "h-5 w-5 transition-transform duration-fast",
                saved && "fill-current scale-110"
              )}
              aria-hidden="true"
            />
            {saveLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-baseline gap-2 mb-2">
          <h3 className="font-display text-lg font-semibold text-text">{city}</h3>
          <span className="text-text-muted text-sm">{country}</span>
        </div>

        {description && (
          <p className="text-sm text-text-muted line-clamp-2 mb-3">{description}</p>
        )}

        {/* Meta */}
        <div className="flex flex-wrap items-center gap-3 mb-3 text-xs text-text-muted">
          {duration && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {duration}
            </span>
          )}
          {vibe && vibe.length > 0 && (
            <span className="flex items-center gap-1">
              {vibe.slice(0, 3).map((v, i) => (
                <Badge key={i} variant="default" size="sm" className="text-xs">
                  {v}
                </Badge>
              ))}
            </span>
          )}
        </div>

        {/* Price & CTA */}
        <div className="mt-auto pt-3 border-t border-border flex items-center justify-between">
          {priceFrom && (
            <span className="font-mono text-lg font-semibold text-text">
              From {formatCurrency(priceFrom, currency)}
            </span>
          )}
          <Link href={href}>
            <Button size="sm" variant="secondary" className="w-full sm:w-auto">
              Explore
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}