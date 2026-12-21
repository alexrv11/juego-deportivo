"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, Zap, BarChart3, Loader2 } from "lucide-react";
import { Card, Badge } from "@cashbet/ui";
import { EventFilters } from "./event-filters";
import { useEvents } from "../hooks/use-events";

function formatTimeUntil(isoDate: string): string {
  const diff = new Date(isoDate).getTime() - Date.now();
  if (diff < 0) return "In progress";
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hours >= 24) return `${Math.floor(hours / 24)}d`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function EventsGrid() {
  const [filter, setFilter] = useState<"all" | "live" | "upcoming">("all");
  const { data: events = [], isLoading, error } = useEvents();

  const filtered = filter === "all" ? events : events.filter((e) => e.status === filter);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-16 text-[var(--text-muted)]">
        <p className="text-lg">Failed to load events</p>
        <p className="text-sm mt-1">{error.message}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <EventFilters onFilterChange={setFilter} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((event) => (
          <Link key={event.id} href={`/match/${event.externalId}`}>
            <Card hover className="h-full">
              <div className="flex items-center justify-between mb-4">
                {event.status === "live" ? (
                  <Badge variant="success">
                    <span className="relative flex h-2 w-2 mr-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                    </span>
                    LIVE
                  </Badge>
                ) : (
                  <Badge variant="info">UPCOMING</Badge>
                )}
                <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                  <Clock className="h-3 w-3" />
                  {event.startTime ? formatTimeUntil(event.startTime) : "TBD"}
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {event.homeTeam}
                  </span>
                  {event.status === "live" && (
                    <Zap className="h-4 w-4 text-[var(--status-warning)]" />
                  )}
                </div>
                <div className="flex items-center justify-center">
                  <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">
                    vs
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {event.awayTeam}
                  </span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border-default)] flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <BarChart3 className="h-3 w-3" />
                {event.marketCount} {event.marketCount === 1 ? "market" : "markets"}
              </div>
            </Card>
          </Link>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-16 text-[var(--text-muted)]">
          <p className="text-lg">No events found</p>
          <p className="text-sm mt-1">Check back later for more events</p>
        </div>
      )}
    </div>
  );
}
