"use client";

import Image from "next/image";
import { cn, formatCurrency } from "@/lib/utils";
import { MapPin, Star, Bookmark, Loader2, ChevronDown, ChevronUp, Calendar, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import { useState } from "react";
import { StayProperty, StayRoom } from "@/lib/domain/stay";
import { AMENITY_ICONS, PROPERTY_TYPE_LABELS } from "@/lib/domain/stay";

interface StayCardProps {
  stay: StayProperty;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms: number;
  onSave?: (stay: StayProperty, roomId?: string) => void;
  saved?: boolean;
  onCompare?: (stay: StayProperty) => void;
  comparing?: boolean;
  showDetails?: boolean;
  onToggleDetails?: () => void;
}

const AmenityIcon = ({ name }: { name: string }) => {
  const iconName = AMENITY_ICONS[name] || "check";
  // Return a simple icon component
  return (
    <span className="flex items-center gap-1 text-xs text-text-muted" title={name}>
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        {(() => {
          switch (iconName) {
            case "wifi":
              return (
                <>
                  <path d="M5 12.55a11 11 0 0 1 14.08 0" />
                  <path d="M1.42 9a16 16 0 0 1 21.16 0" />
                  <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
                  <line x1="12" y1="20" x2="12.01" y2="20" />
                </>
              );
            case "pool":
              return (
                <>
                  <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
                  <path d="M12 6v12" />
                  <path d="M6 12h12" />
                </>
              );
            case "dumbbell":
              return (
                <>
                  <path d="M12 2v20" />
                  <path d="M2 12h20" />
                  <circle cx="12" cy="12" r="10" />
                </>
              );
            case "sparkles":
              return (
                <>
                  <path d="M12 2v20" />
                  <path d="M2 12h20" />
                  <circle cx="12" cy="12" r="10" />
                </>
              );
            case "utensils":
              return (
                <>
                  <path d="M3 12h18" />
                  <path d="M12 3v18" />
                  <circle cx="12" cy="12" r="10" />
                </>
              );
            case "glass-water":
              return (
                <>
                  <path d="M12 2v20" />
                  <path d="M2 12h20" />
                  <circle cx="12" cy="12" r="10" />
                </>
              );
            case "parking-circle":
              return (
                <>
                  <circle cx="12" cy="12" r="10" />
                  <path d="M9 12h6" />
                  <path d="M12 9v6" />
                </>
              );
            case "snowflake":
              return (
                <>
                  <path d="M12 2v20" />
                  <path d="M2 12h20" />
                  <path d="M4.93 4.93l14.14 14.14" />
                  <path d="M4.93 19.07l14.14-14.14" />
                </>
              );
            case "bell":
              return (
                <>
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </>
              );
            case "shirt":
              return (
                <>
                  <path d="M12 2v20" />
                  <path d="M2 12h20" />
                  <circle cx="12" cy="12" r="10" />
                </>
              );
            case "coffee":
              return (
                <>
                  <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                  <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                </>
              );
            case "square":
              return <rect x="3" y="3" width="18" height="18" rx="2" />;
            case "chef-hat":
              return (
                <>
                  <path d="M12 3v10" />
                  <path d="M6 13h12" />
                  <path d="M4 13v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" />
                </>
              );
            case "washing-machine":
              return (
                <>
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 2v20" />
                  <path d="M2 12h20" />
                </>
              );
            case "wind":
              return (
                <>
                  <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" />
                </>
              );
            case "elevator":
              return (
                <>
                  <rect x="4" y="4" width="16" height="16" rx="2" />
                  <path d="M8 4v16" />
                  <path d="M16 4v16" />
                </>
              );
            case "clock":
              return (
                <>
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 6v6l4 2" />
                </>
              );
            case "shield":
              return <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />;
            case "briefcase":
              return (
                <>
                  <rect x="2" y="7" width="20" height="14" rx="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </>
              );
            case "heart":
              return <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />;
            case "plane":
              return (
                <>
                  <path d="M22 20V8a2 2 0 0 0-1-1.73l-6-4a2 2 0 0 0-2 0l-6 4A2 2 0 0 0 2 8v12" />
                  <path d="M22 16.5V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 .58-1.41" />
                </>
              );
            case "book-open":
              return (
                <>
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                </>
              );
            case "landmark":
              return (
                <>
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </>
              );
            default:
              return <circle cx="12" cy="12" r="10" />;
          }
        })()}
      </svg>
      <span>{name}</span>
    </span>
  );
};

export function StayCard({
  stay,
  checkIn,
  checkOut,
  guests,
  rooms,
  onSave,
  saved = false,
  onCompare,
  comparing = false,
  showDetails = false,
  onToggleDetails,
}: StayCardProps) {
  const [expanded, setExpanded] = useState(showDetails);
  const [saveLoading, setSaveLoading] = useState(false);
  const [compareLoading, setCompareLoading] = useState(false);

  const nights = Math.ceil(
    (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000
  );

  const cheapestRoom = stay.rooms.length > 0
    ? stay.rooms.reduce(
        (min, room) => (room.pricePerNight.amount < min.pricePerNight.amount ? room : min),
        stay.rooms[0]!
      )
    : null;

  const totalPrice = cheapestRoom ? cheapestRoom.pricePerNight.amount * nights : 0;

  const handleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onSave && cheapestRoom) {
      setSaveLoading(true);
      onSave(stay, cheapestRoom.id);
      setTimeout(() => setSaveLoading(false), 500);
    }
  };

  const handleCompare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onCompare) {
      setCompareLoading(true);
      onCompare(stay);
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
      {/* Image */}
      <div className="relative aspect-[16/9] overflow-hidden">
        <Image
          src={stay.images[0] || "/placeholder-hotel.jpg"}
          alt={`${stay.name}, ${stay.location.city}`}
          fill
          className="object-cover transition-all duration-slow ease-out group-hover:scale-105"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-base/80 via-base/20 to-transparent" />
        <div className="absolute top-3 left-3 right-3 flex justify-between">
          <div className="flex gap-2">
            <Badge variant={stay.isDemo ? "demo" : "live"} size="sm">
              {stay.source}
            </Badge>
            <Badge variant="default" size="sm">
              {PROPERTY_TYPE_LABELS[stay.type]}
            </Badge>
          </div>
          <div className="flex gap-1">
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
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "bg-base/50 hover:bg-base/80 text-text-muted hover:text-accent-cool",
                comparing && "text-accent-cool"
              )}
              onClick={handleCompare}
              disabled={compareLoading}
              aria-label={comparing ? "Remove from comparison" : "Add to comparison"}
              aria-pressed={comparing}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="3" width="7" height="7" rx="1" />
                <rect x="15" y="3" width="7" height="7" rx="1" />
                <rect x="2" y="14" width="7" height="7" rx="1" />
                <rect x="15" y="14" width="7" height="7" rx="1" />
              </svg>
              {compareLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            </Button>
          </div>
        </div>
        {stay.rating && (
          <div className="absolute bottom-3 left-3 flex items-center gap-1 bg-base/90 backdrop-blur px-2 py-1 rounded-lg">
            <Star className="h-4 w-4 fill-accent-warm text-accent-warm" aria-hidden="true" />
            <span className="text-sm font-medium text-text">{stay.rating.toFixed(1)}</span>
            {stay.reviewCount && (
              <span className="text-xs text-text-muted">({stay.reviewCount}+ reviews)</span>
            )}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-text">{stay.name}</h3>
            <div className="flex items-center gap-2 mt-1 text-sm text-text-muted">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{stay.location.city}, {stay.location.country}</span>
              {stay.location.neighborhood && (
                <>
                  <span>•</span>
                  <span>{stay.location.neighborhood}</span>
                </>
              )}
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono text-xl font-semibold text-text">
              {cheapestRoom ? formatCurrency(totalPrice, cheapestRoom.pricePerNight.currency) : "—"}
            </div>
            <div className="text-sm text-text-muted">total ({nights} nights)</div>
          </div>
        </div>

        {/* Amenities */}
        <div className="flex flex-wrap gap-2 mb-3" role="list" aria-label="Amenities">
          {stay.amenities.slice(0, 6).map((amenity) => (
            <AmenityIcon key={amenity} name={amenity} />
          ))}
          {stay.amenities.length > 6 && (
            <Badge variant="default" size="sm">
              +{stay.amenities.length - 6} more
            </Badge>
          )}
        </div>

        {/* Stay Details */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-text-muted mb-3">
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            {checkIn} – {checkOut}
          </span>
          <span className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {guests} guest{guests !== 1 ? "s" : ""}, {rooms} room{rooms !== 1 ? "s" : ""}
          </span>
          {stay.location.distanceToCenter && (
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {stay.location.distanceToCenter} to center
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-border">
          <div className="flex items-center gap-2">
            <span className="font-mono text-lg font-semibold text-text">
              {cheapestRoom ? formatCurrency(cheapestRoom.pricePerNight.amount, cheapestRoom.pricePerNight.currency) : "—"}
            </span>
            <span className="text-text-muted">/night</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleToggleDetails}
              aria-expanded={expanded}
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-4 w-4 mr-1" aria-hidden="true" />
                  Less
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4 mr-1" aria-hidden="true" />
                  More
                </>
              )}
            </Button>
            <Button size="sm" variant="secondary" asChild>
              <a href={stay.deepLink} target="_blank" rel="noopener noreferrer">
                View
              </a>
            </Button>
          </div>
        </div>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="animate-slide-down border-t border-border" role="region" aria-label="Room options">
          <div className="p-4">
            <h4 className="font-medium text-text mb-3">Available Rooms</h4>
            <div className="space-y-2">
              {stay.rooms.map((room) => (
                <div
                  key={room.id}
                  className="flex items-center justify-between p-3 bg-surface-elevated/50 rounded-lg border border-border"
                >
                  <div>
                    <div className="font-medium text-text">{room.name}</div>
                    <div className="text-sm text-text-muted">
                      {room.capacity} guest{room.capacity !== 1 ? "s" : ""} •{" "}
                      {room.isRefundable ? "Free cancellation" : "Non-refundable"}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-lg font-semibold text-text">
                      {formatCurrency(room.totalPrice.amount, room.totalPrice.currency)}
                    </span>
                    <span className="text-sm text-text-muted">total</span>
                    <Button size="sm" variant="secondary">
                      Select
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-border">
              <Button variant="primary" asChild className="w-full">
                <a href={stay.deepLink} target="_blank" rel="noopener noreferrer">
                  View All Details & Book
                </a>
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}