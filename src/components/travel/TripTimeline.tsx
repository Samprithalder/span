"use client";

import { cn, formatDate, formatTime, calculateDuration, formatRelativeTime } from "@/lib/utils";
import {
  MapPin,
  Plane,
  Hotel,
  Clock,
  Calendar,
  MapPin as MapPinIcon,
  Bookmark,
  Loader2,
  ChevronDown,
  ChevronUp,
  MoreHorizontal,
  ExternalLink,
  Landmark,
  Utensils,
  Sparkles,
  ArrowRightLeft,
  Coffee,
  Users,
  Circle,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/Separator";
import { useState } from "react";
import { Trip, TripActivity, TripTransport, TripAccommodation, TripResearch, ACTIVITY_TYPE_LABELS, RESEARCH_TYPE_LABELS } from "@/lib/domain/trip";
import { FlightOffer } from "@/lib/domain/flight";
import { StayProperty } from "@/lib/domain/stay";

interface TripTimelineProps {
  trip: Trip;
  onAddActivity?: (day: number) => void;
  onAddTransport?: () => void;
  onAddAccommodation?: () => void;
  onEditActivity?: (activity: TripActivity) => void;
  onDeleteActivity?: (id: string) => void;
  onSaveResearch?: (research: TripResearch) => void;
}

const ACTIVITY_ICONS: Record<TripActivity["type"], typeof MapPin> = {
  sightseeing: Landmark,
  dining: Utensils,
  experience: Sparkles,
  transfer: ArrowRightLeft,
  "free-time": Coffee,
  meeting: Users,
  other: Circle,
};

function getActivityIcon(type: TripActivity["type"]) {
  return ACTIVITY_ICONS[type] || MapPin;
}

function formatActivityTime(activity: TripActivity): string {
  if (activity.startTime && activity.endTime) {
    return `${activity.startTime} – ${activity.endTime}`;
  }
  if (activity.startTime) {
    return activity.startTime;
  }
  return "All day";
}

export function TripTimeline({
  trip,
  onAddActivity,
  onAddTransport,
  onAddAccommodation,
  onEditActivity,
  onDeleteActivity,
  onSaveResearch,
}: TripTimelineProps) {
  const [expandedDays, setExpandedDays] = useState<Set<number>>(new Set());

  // Group activities by day
  const activitiesByDay = new Map<number, TripActivity[]>();
  trip.activities.forEach((activity) => {
    if (!activitiesByDay.has(activity.day)) {
      activitiesByDay.set(activity.day, []);
    }
    activitiesByDay.get(activity.day)!.push(activity);
  });

  // Sort activities within each day by start time
  activitiesByDay.forEach((activities) => {
    activities.sort((a, b) => {
      if (!a.startTime && !b.startTime) return 0;
      if (!a.startTime) return 1;
      if (!b.startTime) return -1;
      return a.startTime.localeCompare(b.startTime);
    });
  });

  const days = Array.from({ length: trip.destinations.length }, (_, i) => i + 1);

  const toggleDay = (day: number) => {
    setExpandedDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  };

  const isDayExpanded = (day: number) => expandedDays.has(day);

  const getDateForDay = (day: number) => {
    const dest = trip.destinations[day - 1];
    if (dest) return dest.arrivalDate;
    const start = new Date(trip.startDate);
    start.setDate(start.getDate() + day - 1);
    return start.toISOString().split("T")[0];
  };

  const getDestinationForDay = (day: number) => {
    return trip.destinations[day - 1];
  };

  return (
    <div className="space-y-4" role="list" aria-label="Trip timeline">
      {days.map((day) => {
        const date = getDateForDay(day);
        const destination = getDestinationForDay(day);
        const dayActivities = activitiesByDay.get(day) || [];
        const dayTransports = trip.transport.filter((t) => {
          const depDate = new Date(t.departure).toISOString().split("T")[0];
          return depDate === date;
        });
        const dayAccommodations = trip.accommodations.filter((a) => {
          const checkIn = new Date(a.checkIn).toISOString().split("T")[0];
          return checkIn === date;
        });

        const hasContent = dayActivities.length > 0 || dayTransports.length > 0 || dayAccommodations.length > 0;
        const expanded = isDayExpanded(day);

        return (
          <Card key={day} variant="default" className="overflow-hidden">
            {/* Day Header */}
            <div className="px-4 py-3 border-b border-border">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-accent-cool/10 flex items-center justify-center">
                    <span className="font-display text-xl font-bold text-accent-cool">{day}</span>
                  </div>
                  <div>
                    <div className="font-medium text-text">{formatDate(date ?? "")}</div>
                    {destination && (
                      <div className="text-sm text-text-muted flex items-center gap-1">
                        <MapPinIcon className="h-3.5 w-3.5" />
                        {destination.city}, {destination.country}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {onAddActivity && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onAddActivity?.(day)}
                      className="text-text-muted hover:text-accent-cool"
                    >
                      <span className="hidden sm:inline">Add activity</span>
                      <MapPin className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => toggleDay(day)}
                    aria-expanded={expanded}
                    aria-controls={`day-${day}-content`}
                  >
                    {expanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                  </Button>
                </div>
              </div>
            </div>

            {/* Day Content */}
            <div
              id={`day-${day}-content`}
              className={cn("overflow-hidden transition-all duration-normal", expanded ? "max-h-[2000px]" : "max-h-0")}
              role="region"
              aria-label={`Day ${day} activities`}
            >
              <div className="px-4 pb-4">
                {/* Timeline */}
                <div className="relative pl-10">
                  <div className="absolute left-3 top-0 bottom-0 w-px bg-border" aria-hidden="true" />

                  {/* Transport */}
                  {dayTransports.map((transport) => (
                    <TimelineItem
                      key={transport.id}
                      time={formatTime(transport.departure)}
                      icon={Plane}
                      iconColor="text-accent-cool"
                      title={`${transport.type.charAt(0).toUpperCase() + transport.type.slice(1)}: ${transport.from} → ${transport.to}`}
                      subtitle={
                        <>
                          {formatTime(transport.departure)} – {formatTime(transport.arrival)} •{" "}
                          {calculateDuration(transport.departure, transport.arrival)}
                        </>
                      }
                      cost={undefined}
                      location={undefined}
                      actions={
                        transport.flightData && (
                          <Button variant="ghost" size="icon" asChild>
                            <a href={transport.flightData.deepLink} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          </Button>
                        )
                      }
                    />
                  ))}

                  {/* Accommodation */}
                  {dayAccommodations.map((acc) => (
                    <TimelineItem
                      key={acc.id}
                      time={formatTime(acc.checkIn)}
                      icon={Hotel}
                      iconColor="text-accent-warm"
                      title={`Check-in: ${acc.propertyName}`}
                      subtitle={
                        <>
                          {acc.roomName} • {formatDate(acc.checkIn)} – {formatDate(acc.checkOut)}
                        </>
                      }
                      cost={undefined}
                      location={undefined}
                      actions={
                        <Button variant="ghost" size="icon" asChild>
                          <a href={acc.deepLink} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </Button>
                      }
                    />
                  ))}

                  {/* Activities */}
                  {dayActivities.map((activity) => (
                    <TimelineItem
                      key={activity.id}
                      time={formatActivityTime(activity)}
                      icon={getActivityIcon(activity.type)}
                      iconColor="text-text"
                      title={activity.title}
                      subtitle={activity.description}
                      type={activity.type}
                      cost={activity.cost}
                      location={activity.location}
                      researchCount={activity.researchIds.length}
                      onEdit={() => onEditActivity?.(activity)}
                      onDelete={() => onDeleteActivity?.(activity.id)}
                    />
                  ))}

                  {/* Empty State */}
                  {!hasContent && (
                    <div className="py-8 text-center">
                      <div className="w-px h-12 bg-border mx-auto mb-4 relative">
                        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-border border-2 border-base" />
                      </div>
                      <p className="text-text-muted text-sm mb-4">No plans for this day yet</p>
                      <div className="flex items-center justify-center gap-2">
                        {onAddActivity && (
                          <Button variant="secondary" size="sm" onClick={() => onAddActivity(day)}>
                            <MapPin className="h-4 w-4 mr-1" />
                            Add Activity
                          </Button>
                        )}
                        {onAddTransport && (
                          <Button variant="ghost" size="sm" onClick={onAddTransport}>
                            <Plane className="h-4 w-4 mr-1" />
                            Add Transport
                          </Button>
                        )}
                        {onAddAccommodation && (
                          <Button variant="ghost" size="sm" onClick={onAddAccommodation}>
                            <Hotel className="h-4 w-4 mr-1" />
                            Add Stay
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Saved Research for this day */}
                {trip.research.length > 0 && (
                  <div className="mt-6 pt-4 border-t border-border">
                    <h4 className="font-medium text-text mb-3 flex items-center gap-2">
                      <Bookmark className="h-5 w-5" />
                      Saved Research
                    </h4>
                    <div className="space-y-2">
                      {trip.research
                        .filter((r) => r.day === day || !r.day)
                        .map((research) => (
                          <ResearchSummaryItem
                            key={research.id}
                            research={research}
                            onSave={() => onSaveResearch?.(research)}
                          />
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

interface TimelineItemProps {
  time: string;
  icon: typeof MapPin;
  iconColor: string;
  title: string;
  subtitle?: React.ReactNode;
  type?: TripActivity["type"];
  cost: { amount: number; currency: string } | undefined;
  location: string | undefined;
  researchCount?: number;
  actions?: React.ReactNode;
  onEdit?: () => void;
  onDelete?: () => void;
}

function TimelineItem({
  time,
  icon: Icon,
  iconColor,
  title,
  subtitle,
  type,
  cost,
  location,
  researchCount,
  actions,
  onEdit,
  onDelete,
}: TimelineItemProps) {
  return (
    <div className="relative pb-6 last:pb-0">
      <div className="absolute left-3 top-1 w-2.5 h-2.5 rounded-full bg-accent-cool border-2 border-base" aria-hidden="true" />
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-surface border border-border flex items-center justify-center">
          <Icon className={cn("h-4 w-4", iconColor)} aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0 pt-0.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-medium text-text">{title}</div>
              {subtitle && (
                <div className="text-sm text-text-muted mt-0.5">{subtitle}</div>
              )}
            </div>
            <div className="flex items-center gap-1">
              {time && (
                <span className="font-mono text-xs text-text-muted whitespace-nowrap">{time}</span>
              )}
              {cost && (
                <span className="font-mono text-xs text-accent-warm">
                  {cost.amount} {cost.currency}
                </span>
              )}
              {location && (
                <span className="flex items-center gap-1 text-xs text-text-muted">
                  <MapPinIcon className="h-3 w-3" />
                  {location}
                </span>
              )}
              {researchCount && researchCount > 0 && (
                <Badge variant="default" size="sm">
                  <Bookmark className="h-3 w-3 mr-1" />
                  {researchCount}
                </Badge>
              )}
              {actions}
            </div>
          </div>
          {(onEdit || onDelete) && (
            <div className="mt-2 flex items-center gap-2">
              {onEdit && (
                <Button variant="ghost" size="sm" onClick={onEdit}>
                  Edit
                </Button>
              )}
              {onDelete && (
                <Button variant="ghost" size="sm" className="text-error hover:text-error" onClick={onDelete}>
                  Delete
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface ResearchSummaryItemProps {
  research: TripResearch;
  onSave: () => void;
}

function ResearchSummaryItem({ research, onSave }: ResearchSummaryItemProps) {
  return (
    <div className="flex items-start gap-3 p-3 bg-surface-elevated/50 rounded-lg border border-border">
      <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-accent-deep/20 flex items-center justify-center">
        <span className="font-mono text-xs text-accent-deep">{(research.type?.[0] ?? "?").toUpperCase()}</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <a
            href={research.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-text hover:text-accent-cool line-clamp-1"
          >
            {research.title}
          </a>
          <Button variant="ghost" size="icon" onClick={onSave} aria-label="Save to trip">
            <Bookmark className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex items-center gap-2 mt-1 text-xs text-text-muted">
          <Badge variant="default" size="sm">{RESEARCH_TYPE_LABELS[research.type]}</Badge>
          <span>{research.source}</span>
          <span>{formatRelativeTime(research.retrievedAt)}</span>
        </div>
      </div>
    </div>
  );
}