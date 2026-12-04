"use client";

import { cn, formatCurrency, formatTime, calculateDuration } from "@/lib/utils";
import { Clock, MapPin, Loader2, Bookmark, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import { useState } from "react";
import { FlightOffer, FlightSegment } from "@/lib/domain/flight";

interface FlightCardProps {
  flight: FlightOffer;
  onSave?: (flight: FlightOffer) => void;
  saved?: boolean;
  onCompare?: (flight: FlightOffer) => void;
  comparing?: boolean;
  showDetails?: boolean;
  onToggleDetails?: () => void;
}

function SegmentRow({ segment, isLast }: { segment: FlightSegment; isLast: boolean }) {
  const departureTime = formatTime(segment.departure.time);
  const arrivalTime = formatTime(segment.arrival.time);
  const duration = calculateDuration(segment.departure.time, segment.arrival.time);

  return (
    <div className="flex items-center gap-4 py-3">
      <div className="flex flex-col items-center w-24 text-right text-sm">
        <span className="font-mono font-semibold text-text">{departureTime}</span>
        <span className="text-text-muted">{segment.departure.city}</span>
        <span className="text-xs text-text-muted">{segment.departure.airport}</span>
      </div>
      <div className="flex-1 flex flex-col items-center relative">
        <div className="flex items-center gap-2 w-full">
          <div className="flex-1 h-px bg-border" />
          <span className="text-xs text-text-muted px-2 whitespace-nowrap">
            {segment.carrier} {segment.flightNumber}
          </span>
          <div className="flex-1 h-px bg-border" />
        </div>
        <div className="flex items-center gap-1 mt-1 text-xs text-text-muted">
          <span>{duration}</span>
        </div>
      </div>
      <div className="flex flex-col items-center w-24 text-left text-sm">
        <span className="font-mono font-semibold text-text">{arrivalTime}</span>
        <span className="text-text-muted">{segment.arrival.city}</span>
        <span className="text-xs text-text-muted">{segment.arrival.airport}</span>
      </div>
      {!isLast && (
        <div className="flex items-center justify-center w-8 h-8">
          <span className="text-text-muted">⟶</span>
        </div>
      )}
    </div>
  );
}

export function FlightCard({
  flight,
  onSave,
  saved = false,
  onCompare,
  comparing = false,
  showDetails = false,
  onToggleDetails,
}: FlightCardProps) {
  const [expanded, setExpanded] = useState(showDetails);
  const [saveLoading, setSaveLoading] = useState(false);
  const [compareLoading, setCompareLoading] = useState(false);

  const firstSegment = flight.segments[0];
  const lastSegment = flight.segments[flight.segments.length - 1];
  const totalDuration = firstSegment && lastSegment
    ? calculateDuration(firstSegment.departure.time, lastSegment.arrival.time)
    : "";

  const handleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onSave) {
      setSaveLoading(true);
      onSave(flight);
      setTimeout(() => setSaveLoading(false), 500);
    }
  };

  const handleCompare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onCompare) {
      setCompareLoading(true);
      onCompare(flight);
      setTimeout(() => setCompareLoading(false), 300);
    }
  };

  const handleToggleDetails = () => {
    if (onToggleDetails) {
      onToggleDetails();
    } else {
      setExpanded(!expanded);
    }
  };

  return (
    <Card variant="interactive" className="overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Badge variant={flight.isDemo ? "demo" : "live"} size="sm">
            {flight.source}
          </Badge>
          <div className="flex items-center gap-1 text-sm">
            <span className="font-mono font-semibold text-text">
              {formatCurrency(flight.price.amount, flight.price.currency)}
            </span>
            <span className="text-text-muted">total</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "text-text-muted hover:text-accent-warm",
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
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "text-text-muted hover:text-accent-cool",
              comparing && "text-accent-cool"
            )}
            onClick={handleCompare}
            disabled={compareLoading}
            aria-label={comparing ? "Remove from comparison" : "Add to comparison"}
            aria-pressed={comparing}
          >
            <span className="relative">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="3" width="7" height="7" rx="1" />
                <rect x="15" y="3" width="7" height="7" rx="1" />
                <rect x="2" y="14" width="7" height="7" rx="1" />
                <rect x="15" y="14" width="7" height="7" rx="1" />
              </svg>
              {comparing && (
                <span className="absolute -top-1 -right-1 h-4 w-4 bg-accent-cool text-base rounded-full text-[10px] flex items-center justify-center">
                  ✓
                </span>
              )}
            </span>
            {compareLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          </Button>
        </div>
      </div>

      {/* Summary Row */}
      <div className="px-4 py-3 border-b border-border flex flex-wrap items-center gap-4 text-sm">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <span className="font-medium text-text">{totalDuration}</span>
          <span className="text-text-muted">•</span>
          <span className="text-text-muted">
            {flight.stops} stop{flight.stops !== 1 ? "s" : ""}
          </span>
          <span className="text-text-muted">•</span>
          <span className="text-text-muted capitalize">{firstSegment?.cabin ?? ""}</span>
        </div>
        <div className="flex items-center gap-1 text-text-muted">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {firstSegment?.departure.city ?? ""} →{" "}
            {lastSegment?.arrival.city ?? ""}
          </span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleToggleDetails}
          className="ml-auto"
          aria-expanded={expanded}
        >
          {expanded ? (
            <>
              <ChevronUp className="h-4 w-4 mr-1" aria-hidden="true" />
              Less details
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4 mr-1" aria-hidden="true" />
              More details
            </>
          )}
        </Button>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="animate-slide-down px-4 pb-4" role="region" aria-label="Flight segments">
          <Separator className="my-2" />
          {flight.segments.map((segment, index) => (
            <SegmentRow key={segment.id} segment={segment} isLast={index === flight.segments.length - 1} />
          ))}
          <Separator className="my-2" />
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-text-muted">
              <span>Baggage:</span>
              <span>
                {flight.baggage.carryOn ? "Carry-on ✓" : "No carry-on"}
                {flight.baggage.checkedBags > 0 && (
                  <>
                    <span>•</span>
                    <span>{flight.baggage.checkedBags} checked bag{flight.baggage.checkedBags > 1 ? "s" : ""}</span>
                  </>
                )}
              </span>
            </div>
            <Button
              variant="primary"
              size="sm"
              asChild
            >
              <a href={flight.deepLink} target="_blank" rel="noopener noreferrer">
                View Details
              </a>
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}