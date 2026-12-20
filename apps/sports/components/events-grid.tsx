"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, Zap, BarChart3 } from "lucide-react";
import { Card } from "@gannar/ui";
import { Badge } from "@gannar/ui";
import { EventFilters } from "./event-filters";

interface SportEvent {
  id: string;
  name: string;
  homeTeam: string;
  awayTeam: string;
  status: "live" | "upcoming";
  startTime: string;
  markets: number;
}

const events: SportEvent[] = [
  { id: "evt-001", name: "Real Madrid vs Barcelona", homeTeam: "Real Madrid", awayTeam: "Barcelona", status: "upcoming", startTime: "2h", markets: 3 },
  { id: "evt-002", name: "Manchester City vs Liverpool", homeTeam: "Manchester City", awayTeam: "Liverpool", status: "live", startTime: "30min", markets: 2 },
  { id: "evt-003", name: "Bayern Munich vs PSG", homeTeam: "Bayern Munich", awayTeam: "PSG", status: "upcoming", startTime: "1d", markets: 1 },
  { id: "evt-004", name: "Boca Juniors vs River Plate", homeTeam: "Boca Juniors", awayTeam: "River Plate", status: "upcoming", startTime: "5h", markets: 1 },
  { id: "evt-005", name: "Inter Miami vs LA Galaxy", homeTeam: "Inter Miami", awayTeam: "LA Galaxy", status: "live", startTime: "15min", markets: 2 },
];

export function EventsGrid() {
  const [filter, setFilter] = useState<"all" | "live" | "upcoming">("all");

  const filtered = filter === "all" ? events : events.filter((e) => e.status === filter);

  return (
    <div>
      <div className="mb-6">
        <EventFilters onFilterChange={setFilter} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((event) => (
          <Link key={event.id} href={`/match/${event.id}`}>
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
                  {event.startTime}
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
                {event.markets} {event.markets === 1 ? "market" : "markets"}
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
