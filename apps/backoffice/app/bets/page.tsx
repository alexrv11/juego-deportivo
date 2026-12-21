"use client";

import { Receipt, Loader2 } from "lucide-react";
import { Card, Badge } from "@cashbet/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@cashbet/ui";
import { useBets } from "../../hooks/use-bets";

const statusVariant: Record<string, "info" | "success" | "danger" | "neutral" | "warning"> = {
  reserved: "info",
  debited: "info",
  won: "success",
  lost: "danger",
  cancelled: "neutral",
  cashed_out: "warning",
  rejected: "danger",
};

export default function BetsPage() {
  const { data: bets = [], isLoading } = useBets();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  const totalStake = bets.reduce((sum, b) => sum + parseFloat(b.stake), 0);
  const activeBets = bets.filter((b) => b.status === "reserved" || b.status === "debited").length;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Receipt className="w-6 h-6 text-[var(--accent-primary)]" />
            Bets
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            All bet reservations and settlements
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm text-[var(--text-secondary)]">
          <span>{bets.length} total</span>
          <span className="text-[var(--border-default)]">|</span>
          <span>{activeBets} active</span>
          <span className="text-[var(--border-default)]">|</span>
          <span>${totalStake.toLocaleString("en-US", { minimumFractionDigits: 2 })} volume</span>
        </div>
      </div>

      <Card className="p-0 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reserve ID</TableHead>
              <TableHead>Player</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Stake</TableHead>
              <TableHead>Potential Payout</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bets.map((bet) => (
              <TableRow key={bet.reserveId}>
                <TableCell className="font-mono text-xs">{bet.reserveId}</TableCell>
                <TableCell className="font-medium text-[var(--text-primary)]">
                  {bet.playerName ?? "Unknown"}
                </TableCell>
                <TableCell>
                  {bet.selections?.[0]?.eventId ?? "-"}
                </TableCell>
                <TableCell>${parseFloat(bet.stake).toLocaleString("en-US", { minimumFractionDigits: 2 })}</TableCell>
                <TableCell>${parseFloat(bet.potentialPayout).toLocaleString("en-US", { minimumFractionDigits: 2 })}</TableCell>
                <TableCell>
                  <Badge variant={statusVariant[bet.status] ?? "neutral"}>{bet.status}</Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {bet.createdAt ? new Date(bet.createdAt).toLocaleString() : "-"}
                </TableCell>
              </TableRow>
            ))}
            {bets.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-[var(--text-muted)] py-6">
                  No bets yet
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
