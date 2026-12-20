"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, Zap, ChevronDown, Trophy, Wallet } from "lucide-react";
import { Card, Badge, Button } from "@gannar/ui";
import { BetSlip, type BetSelection } from "./bet-slip";

interface Selection {
  id: string;
  name: string;
  odds: number;
}

interface Market {
  name: string;
  selections: Selection[];
}

interface MatchEvent {
  id: string;
  homeTeam: string;
  awayTeam: string;
  status: "live" | "upcoming";
  startTime: string;
}

const allEvents: Record<string, MatchEvent> = {
  "evt-001": { id: "evt-001", homeTeam: "Real Madrid", awayTeam: "Barcelona", status: "upcoming", startTime: "2h" },
  "evt-002": { id: "evt-002", homeTeam: "Manchester City", awayTeam: "Liverpool", status: "live", startTime: "30min" },
  "evt-003": { id: "evt-003", homeTeam: "Bayern Munich", awayTeam: "PSG", status: "upcoming", startTime: "1d" },
  "evt-004": { id: "evt-004", homeTeam: "Boca Juniors", awayTeam: "River Plate", status: "upcoming", startTime: "5h" },
  "evt-005": { id: "evt-005", homeTeam: "Inter Miami", awayTeam: "LA Galaxy", status: "live", startTime: "15min" },
};

const allMarkets: Record<string, Market[]> = {
  "evt-001": [
    { name: "Match Winner", selections: [
      { id: "s1", name: "Real Madrid", odds: 2.10 },
      { id: "s2", name: "Draw", odds: 3.40 },
      { id: "s3", name: "Barcelona", odds: 3.20 },
    ]},
    { name: "Over/Under 2.5", selections: [
      { id: "s4", name: "Over 2.5", odds: 1.85 },
      { id: "s5", name: "Under 2.5", odds: 1.95 },
    ]},
    { name: "Both Teams Score", selections: [
      { id: "s6", name: "Yes", odds: 1.75 },
      { id: "s7", name: "No", odds: 2.05 },
    ]},
  ],
  "evt-002": [
    { name: "Match Winner", selections: [
      { id: "s8", name: "Manchester City", odds: 1.90 },
      { id: "s9", name: "Draw", odds: 3.60 },
      { id: "s10", name: "Liverpool", odds: 3.80 },
    ]},
    { name: "Over/Under 2.5", selections: [
      { id: "s11", name: "Over 2.5", odds: 1.70 },
      { id: "s12", name: "Under 2.5", odds: 2.10 },
    ]},
  ],
  "evt-003": [
    { name: "Match Winner", selections: [
      { id: "s13", name: "Bayern Munich", odds: 2.00 },
      { id: "s14", name: "Draw", odds: 3.50 },
      { id: "s15", name: "PSG", odds: 3.30 },
    ]},
  ],
  "evt-004": [
    { name: "Match Winner", selections: [
      { id: "s16", name: "Boca Juniors", odds: 2.50 },
      { id: "s17", name: "Draw", odds: 3.10 },
      { id: "s18", name: "River Plate", odds: 2.80 },
    ]},
  ],
  "evt-005": [
    { name: "Match Winner", selections: [
      { id: "s19", name: "Inter Miami", odds: 2.20 },
      { id: "s20", name: "Draw", odds: 3.30 },
      { id: "s21", name: "LA Galaxy", odds: 3.10 },
    ]},
    { name: "Over/Under 2.5", selections: [
      { id: "s22", name: "Over 2.5", odds: 1.80 },
      { id: "s23", name: "Under 2.5", odds: 2.00 },
    ]},
  ],
};

export function MatchDetail({ eventId }: { eventId: string }) {
  const [betSelections, setBetSelections] = useState<BetSelection[]>([]);
  const [stake, setStake] = useState("");
  const [expandedMarkets, setExpandedMarkets] = useState<Record<string, boolean>>({});
  const [betPlaced, setBetPlaced] = useState(false);

  const event = allEvents[eventId];
  const markets = allMarkets[eventId] ?? [];

  if (!event) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-lg text-[var(--text-primary)] mb-2">Event not found</p>
          <Link href="/">
            <Button variant="secondary">Back to Events</Button>
          </Link>
        </div>
      </div>
    );
  }

  // Default all markets to expanded
  const isExpanded = (name: string) => expandedMarkets[name] !== false;

  const toggleMarket = (name: string) => {
    setExpandedMarkets((prev) => ({ ...prev, [name]: !isExpanded(name) }));
  };

  const isSelected = (id: string) => betSelections.some((s) => s.id === id);

  const toggleSelection = (marketName: string, selection: Selection) => {
    if (isSelected(selection.id)) {
      setBetSelections((prev) => prev.filter((s) => s.id !== selection.id));
    } else {
      setBetSelections((prev) => [
        ...prev,
        {
          id: selection.id,
          marketName,
          selectionName: selection.name,
          odds: selection.odds,
        },
      ]);
    }
  };

  const handlePlaceBet = () => {
    setBetPlaced(true);
    setTimeout(() => {
      setBetSelections([]);
      setStake("");
      setBetPlaced(false);
    }, 2000);
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-[var(--border-default)] bg-[var(--background-card)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <Trophy className="h-6 w-6 text-[var(--accent-primary)]" />
              <span className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                GANNAR
              </span>
            </div>
            <Link
              href="/account"
              className="flex items-center gap-2 bg-[var(--background-primary)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-3 py-1.5 hover:border-[var(--border-hover)] transition-colors"
            >
              <Wallet className="h-4 w-4 text-[var(--accent-primary)]" />
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                $5,000.00
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back button */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>

        {/* Match header */}
        <Card className="mb-6">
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
            <span className="flex items-center gap-1 text-sm text-[var(--text-muted)]">
              <Clock className="h-4 w-4" />
              {event.status === "live" ? `${event.startTime} played` : `Starts in ${event.startTime}`}
            </span>
          </div>
          <div className="flex items-center justify-center gap-6 py-4">
            <span className="text-xl font-bold text-[var(--text-primary)] text-right flex-1">
              {event.homeTeam}
            </span>
            <div className="flex flex-col items-center gap-1">
              {event.status === "live" && (
                <Zap className="h-5 w-5 text-[var(--status-warning)]" />
              )}
              <span className="text-sm font-medium text-[var(--text-muted)]">VS</span>
            </div>
            <span className="text-xl font-bold text-[var(--text-primary)] text-left flex-1">
              {event.awayTeam}
            </span>
          </div>
        </Card>

        {/* Success banner */}
        {betPlaced && (
          <div className="mb-6 bg-green-500/15 border border-green-500/30 rounded-[var(--radius-md)] p-4 text-center">
            <p className="text-sm font-medium text-green-400">
              Bet placed successfully!
            </p>
          </div>
        )}

        {/* Markets + Bet Slip layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Markets */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Markets</h2>
            {markets.map((market) => (
              <Card key={market.name}>
                <button
                  onClick={() => toggleMarket(market.name)}
                  className="w-full flex items-center justify-between mb-0"
                >
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {market.name}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${
                      isExpanded(market.name) ? "" : "-rotate-90"
                    }`}
                  />
                </button>
                {isExpanded(market.name) && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4">
                    {market.selections.map((sel) => (
                      <button
                        key={sel.id}
                        onClick={() => toggleSelection(market.name, sel)}
                        className={`flex flex-col items-center gap-1 p-3 rounded-[var(--radius-md)] border transition-colors ${
                          isSelected(sel.id)
                            ? "bg-[var(--accent-primary)]/15 border-[var(--accent-primary)] text-[var(--accent-primary)]"
                            : "bg-[var(--background-primary)] border-[var(--border-default)] hover:border-[var(--border-hover)]"
                        }`}
                      >
                        <span className="text-xs text-[var(--text-secondary)]">
                          {sel.name}
                        </span>
                        <span className={`text-sm font-bold ${
                          isSelected(sel.id)
                            ? "text-[var(--accent-primary)]"
                            : "text-[var(--text-primary)]"
                        }`}>
                          {sel.odds.toFixed(2)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>

          {/* Bet Slip Sidebar */}
          <div className="lg:col-span-1">
            <div className="lg:sticky lg:top-8">
              <BetSlip
                selections={betSelections}
                stake={stake}
                onStakeChange={setStake}
                onRemove={(id) =>
                  setBetSelections((prev) => prev.filter((s) => s.id !== id))
                }
                onClear={() => {
                  setBetSelections([]);
                  setStake("");
                }}
                onPlaceBet={handlePlaceBet}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
