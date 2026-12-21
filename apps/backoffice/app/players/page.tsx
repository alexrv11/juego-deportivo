"use client";

import Link from "next/link";
import { Users, Loader2 } from "lucide-react";
import { Card, RiskBadge, Button } from "@cashbet/ui";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@cashbet/ui";
import { usePlayers } from "../../hooks/use-players";

export default function PlayersPage() {
  const { data: players = [], isLoading } = usePlayers();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Users className="w-6 h-6 text-[var(--accent-primary)]" />
            Players
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Manage players and monitor risk levels
          </p>
        </div>
        <span className="text-sm text-[var(--text-secondary)]">
          {players.length} players
        </span>
      </div>

      <Card className="p-0 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>External ID</TableHead>
              <TableHead>Balance</TableHead>
              <TableHead>Risk Level</TableHead>
              <TableHead>Risk Score</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {players.map((player) => (
              <TableRow key={player.id}>
                <TableCell>
                  <Link
                    href={`/players/${player.externalId}`}
                    className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                  >
                    {player.name}
                  </Link>
                </TableCell>
                <TableCell className="font-mono text-xs">{player.externalId}</TableCell>
                <TableCell>${parseFloat(player.balance).toLocaleString("en-US", { minimumFractionDigits: 2 })}</TableCell>
                <TableCell>
                  <RiskBadge level={player.riskLevel} />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1.5 bg-[var(--background-primary)] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${player.riskScore}%`,
                          backgroundColor:
                            player.riskScore >= 70
                              ? "var(--status-danger)"
                              : player.riskScore >= 30
                                ? "var(--status-warning)"
                                : "var(--status-success)",
                        }}
                      />
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">{player.riskScore}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <Link href={`/players/${player.externalId}`}>
                    <Button variant="ghost" size="sm">
                      View
                    </Button>
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
