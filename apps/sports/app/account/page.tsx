"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, Wallet, Loader2, Banknote } from "lucide-react";
import { Card, Badge, Button, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@cashbet/ui";
import { useCurrentPlayer } from "../../hooks/use-player";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../lib/api";
import { queryKeys } from "../../lib/query-keys";

const statusVariant: Record<string, "info" | "success" | "danger" | "neutral" | "warning"> = {
  reserved: "info",
  debited: "info",
  won: "success",
  lost: "danger",
  cancelled: "neutral",
  cashed_out: "warning",
  rejected: "danger",
};

export default function AccountPage() {
  const { data: player, isLoading } = useCurrentPlayer();
  const queryClient = useQueryClient();
  const [cashingOut, setCashingOut] = useState<string | null>(null);

  const balance = player ? parseFloat(player.balance) : 0;
  const bets = player?.bets ?? [];

  async function handleCashOut(reserveId: string) {
    setCashingOut(reserveId);
    try {
      await apiFetch("/cashout", {
        method: "POST",
        body: JSON.stringify({
          source: "sports-app",
          reserveId,
          playerId: player?.externalId ?? "player-001",
        }),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.players.detail(player?.externalId ?? "player-001") });
    } catch {
      // silently fail — UI will refresh
    } finally {
      setCashingOut(null);
    }
  }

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
            <nav className="flex items-center gap-6">
              <Link
                href="/"
                className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Events
              </Link>
              <Link
                href="/account"
                className="text-sm font-medium text-[var(--accent-primary)]"
              >
                My Bets
              </Link>
            </nav>
            <div className="flex items-center gap-2 bg-[var(--background-primary)] border border-[var(--border-default)] rounded-[var(--radius-md)] px-3 py-1.5">
              <Wallet className="h-4 w-4 text-[var(--accent-primary)]" />
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                ${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>

        {/* Balance card */}
        <Card className="mb-8 text-center py-8">
          <p className="text-sm font-medium text-[var(--text-muted)] uppercase tracking-wider mb-2">
            Available Balance
          </p>
          {isLoading ? (
            <Loader2 className="h-8 w-8 animate-spin text-[var(--accent-primary)] mx-auto" />
          ) : (
            <p className="text-4xl font-bold text-[var(--text-primary)]">
              ${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </p>
          )}
          <div className="flex items-center justify-center gap-2 mt-3">
            <Wallet className="h-4 w-4 text-[var(--accent-primary)]" />
            <span className="text-sm text-[var(--text-secondary)]">Main Wallet</span>
          </div>
        </Card>

        {/* Recent bets */}
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-4">
            Recent Bets
          </h2>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" />
            </div>
          ) : bets.length === 0 ? (
            <Card className="text-center py-8">
              <p className="text-[var(--text-muted)]">No bets placed yet</p>
            </Card>
          ) : (
            <Card className="p-0 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reserve ID</TableHead>
                    <TableHead>Stake</TableHead>
                    <TableHead>Potential Payout</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Cash Out</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bets.map((bet) => (
                    <TableRow key={bet.reserveId}>
                      <TableCell>
                        <span className="font-mono text-xs">{bet.reserveId}</span>
                      </TableCell>
                      <TableCell>${parseFloat(bet.stake).toFixed(2)}</TableCell>
                      <TableCell>${parseFloat(bet.potentialPayout).toFixed(2)}</TableCell>
                      <TableCell>
                        <Badge variant={statusVariant[bet.status] ?? "neutral"}>
                          {bet.status === "cashed_out" ? "Cashed Out" : bet.status.charAt(0).toUpperCase() + bet.status.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(bet.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        {bet.cashOutAmount ? (
                          <Button
                            size="sm"
                            onClick={() => handleCashOut(bet.reserveId)}
                            disabled={cashingOut === bet.reserveId}
                          >
                            {cashingOut === bet.reserveId ? (
                              <Loader2 className="h-3 w-3 animate-spin mr-1" />
                            ) : (
                              <Banknote className="h-3 w-3 mr-1" />
                            )}
                            ${bet.cashOutAmount.toFixed(2)}
                          </Button>
                        ) : (
                          <span className="text-xs text-[var(--text-muted)]">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
