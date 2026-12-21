"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, Zap, ChevronDown, Trophy, Wallet, Loader2 } from "lucide-react";
import { Card, Badge, Button } from "@cashbet/ui";
import { BetSlip, type BetSelection } from "./bet-slip";
import { useEvent, type Selection } from "../hooks/use-events";
import { useBalance } from "../hooks/use-player";
import { usePlaceBet } from "../hooks/use-place-bet";

function formatTimeUntil(isoDate: string): string {
  const diff = new Date(isoDate).getTime() - Date.now();
  if (diff < 0) return "In progress";
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hours >= 24) return `${Math.floor(hours / 24)}d`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function MatchDetail({ eventId }: { eventId: string }) {
  const [betSelections, setBetSelections] = useState<BetSelection[]>([]);
  const [stake, setStake] = useState("");
  const [expandedMarkets, setExpandedMarkets] = useState<Record<string, boolean>>({});
  const [showSuccess, setShowSuccess] = useState(false);

  const { data: event, isLoading, error } = useEvent(eventId);
  const { balance, isLoading: balanceLoading } = useBalance();
  const placeBet = usePlaceBet();

  const handlePlaceBet = useCallback(() => {
    if (!event) return;
    const stakeNum = parseFloat(stake);
    if (stakeNum <= 0 || betSelections.length === 0) return;

    placeBet.mutate(
      {
        selections: betSelections,
        stake: stakeNum,
        eventExternalId: event.externalId,
        isLive: event.status === "live",
      },
      {
        onSuccess: () => {
          setShowSuccess(true);
          setTimeout(() => {
            setBetSelections([]);
            setStake("");
            setShowSuccess(false);
          }, 2000);
        },
      },
    );
  }, [event, stake, betSelections, placeBet]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  if (error || !event) {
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

  const markets = event.markets ?? [];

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
          odds: parseFloat(selection.odds),
        },
      ]);
    }
  };

  const displayBalance = balanceLoading
    ? "$..."
    : `$${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-[var(--border-default)] bg-[var(--background-card)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <Trophy className="h-6 w-6 text-[var(--accent-primary)]" />
              <span className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                CASHBET
              </span>
            </div>
            <Link
              href="/account"
              className="flex items-center gap-2 bg-[var(--background-primary)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-3 py-1.5 hover:border-[var(--border-hover)] transition-colors"
            >
              <Wallet className="h-4 w-4 text-[var(--accent-primary)]" />
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {displayBalance}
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
              {event.status === "live"
                ? "In progress"
                : event.startTime
                  ? `Starts in ${formatTimeUntil(event.startTime)}`
                  : "TBD"}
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
        {showSuccess && (
          <div className="mb-6 bg-green-500/15 border border-green-500/30 rounded-[var(--radius-md)] p-4 text-center">
            <p className="text-sm font-medium text-green-400">
              Bet placed successfully!
            </p>
          </div>
        )}

        {/* Error banner */}
        {placeBet.isError && (
          <div className="mb-6 bg-red-500/15 border border-red-500/30 rounded-[var(--radius-md)] p-4 text-center">
            <p className="text-sm font-medium text-red-400">
              {placeBet.error instanceof Error ? placeBet.error.message : "Failed to place bet"}
            </p>
          </div>
        )}

        {/* Markets + Bet Slip layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Markets */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Markets</h2>
            {markets.map((market) => (
              <Card key={market.id}>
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
                    {market.selections.map((sel) => {
                      const odds = parseFloat(sel.odds);
                      return (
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
                            {odds.toFixed(2)}
                          </span>
                        </button>
                      );
                    })}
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
                loading={placeBet.isPending}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
