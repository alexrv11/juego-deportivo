"use client";

import Link from "next/link";
import { ArrowLeft, Trophy, Wallet, Loader2 } from "lucide-react";
import { Card, Badge, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@gannar/ui";
import { useCurrentPlayer } from "../../hooks/use-player";

const statusVariant: Record<string, "info" | "success" | "danger" | "neutral"> = {
  reserved: "info",
  debited: "info",
  won: "success",
  lost: "danger",
  cancelled: "neutral",
  rejected: "danger",
};

export default function AccountPage() {
  const { data: player, isLoading } = useCurrentPlayer();

  const balance = player ? parseFloat(player.balance) : 0;
  const bets = player?.bets ?? [];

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
                          {bet.status.charAt(0).toUpperCase() + bet.status.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(bet.createdAt).toLocaleDateString()}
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
